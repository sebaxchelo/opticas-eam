'use strict';

const crypto = require('crypto');
const { pool, dbState } = require('../db/pool');

const DEFAULT_NEWS_QUERY = '"lentes opticos" OR "salud visual" OR optometria OR oftalmologia OR "lentes de sol" OR "lentes de contacto" OR miopia -camara -smartphone';
const ONE_WEEK_MS = 7 * 24 * 60 * 60 * 1000;
const BROWSER_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

function decodeXmlEntities(str) {
  return String(str || '')
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#x([0-9a-f]+);/gi, (_m, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_m, code) => String.fromCodePoint(Number(code)))
    .replace(/&nbsp;/g, ' ');
}

function sanitizeNoLongDashes(str) {
  return String(str || '')
    .replace(/[\u2014\u2013]/g, '-')
    .replace(/\s+/g, ' ')
    .trim();
}

function stripHtmlTags(html) {
  const decoded = decodeXmlEntities(html);
  return sanitizeNoLongDashes(decoded.replace(/<[^>]+>/g, ' '));
}

function extractXmlTag(block, tagName) {
  const regex = new RegExp(`<${tagName}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tagName}>`, 'i');
  const m = block.match(regex);
  return m ? decodeXmlEntities(m[1]).trim() : '';
}

function isValidNewsPhotoUrl(url) {
  if (!url || !/^https?:\/\//i.test(url)) return false;
  // Reject generic Google News icons, favicons, SVGs, 1x1 pixels, or site logo placeholders
  if (
    /J6_coFbogxhRI9iM864NL|gstatic\.com|google\.com\/images\/branding|googleusercontent\.com\/.*=s\d{1,2}\b|favicon|apple-touch-icon|(?:^|[\/_-])logo(?:[._-]|$)|default[-_.]?(?:image|share|og|thumb)|placeholder|\.svg(?:\?|$)|1x1|spacer\.gif/i.test(
      url
    )
  ) {
    return false;
  }
  return true;
}

function extractArticleImageFromRssXml(itemXml) {
  const mediaMatch =
    itemXml.match(/<media:content[^>]+url=["']([^"']+)["']/i) ||
    itemXml.match(/<media:thumbnail[^>]+url=["']([^"']+)["']/i) ||
    itemXml.match(/<enclosure[^>]+url=["']([^"']+)["'][^>]+type=["']image\//i);
  let candidate = mediaMatch ? decodeXmlEntities(mediaMatch[1]).trim() : '';

  if (!candidate) {
    const rawDesc = extractXmlTag(itemXml, 'description');
    const imgMatch = rawDesc.match(/<img[^>]+src=["']([^"']+)["']/i);
    if (imgMatch) candidate = decodeXmlEntities(imgMatch[1]).trim();
  }

  return isValidNewsPhotoUrl(candidate) ? candidate : '';
}

function extractMetaContent(html, attrName, attrValue) {
  const escaped = attrValue.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re1 = new RegExp(`<meta[^>]+${attrName}=["']${escaped}["'][^>]+content=["']([^"']+)["']`, 'i');
  const re2 = new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]+${attrName}=["']${escaped}["']`, 'i');
  const m = html.match(re1) || html.match(re2);
  return m ? decodeXmlEntities(m[1]).trim() : '';
}

async function decodeGoogleNewsPublisherUrl(guid) {
  if (!guid) return '';
  const cleanGuid = String(guid).trim();
  const articlePageRes = await fetch(`https://news.google.com/rss/articles/${encodeURIComponent(cleanGuid)}`, {
    headers: { 'User-Agent': BROWSER_UA },
    signal: AbortSignal.timeout(4500)
  });
  if (!articlePageRes.ok) return '';

  const html = await articlePageRes.text();
  const sgMatch = html.match(/data-n-a-sg="([^"]+)"/);
  const tsMatch = html.match(/data-n-a-ts="([^"]+)"/);
  if (!sgMatch || !tsMatch) return '';

  const innerPayload = JSON.stringify([
    'garturlreq',
    [
      ['X', 'X', ['X', 'X'], null, null, 1, 1, 'CL:es-419', null, 1, null, null, null, null, null, 0, 1],
      'X',
      'X',
      1,
      [1, 1, 1],
      1,
      1,
      null,
      0,
      0,
      null,
      0
    ],
    cleanGuid,
    Number(tsMatch[1]),
    sgMatch[1]
  ]);

  const body = 'f.req=' + encodeURIComponent(JSON.stringify([[['Fbv4je', innerPayload, null, 'generic']]]));
  const rpcRes = await fetch('https://news.google.com/_/DotsSplashUi/data/batchexecute', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
      'User-Agent': BROWSER_UA
    },
    body,
    signal: AbortSignal.timeout(4500)
  });
  if (!rpcRes.ok) return '';

  const rpcText = await rpcRes.text();
  for (const line of rpcText.split('\n')) {
    if (!line.includes('Fbv4je')) continue;
    try {
      const outer = JSON.parse(line);
      if (!Array.isArray(outer)) continue;
      const entry = outer.find((row) => Array.isArray(row) && row[1] === 'Fbv4je' && typeof row[2] === 'string');
      if (entry) {
        const parsedInner = JSON.parse(entry[2]);
        if (Array.isArray(parsedInner) && typeof parsedInner[1] === 'string' && /^https?:\/\//i.test(parsedInner[1])) {
          return parsedInner[1];
        }
      }
    } catch (_e) {
      // Fallback to next line
    }
  }
  return '';
}

async function fetchPublisherArticlePhotoAndDesc(publisherUrl) {
  if (!publisherUrl || /^https?:\/\/news\.google\.com\//i.test(publisherUrl)) {
    return { image: '', description: '' };
  }

  const res = await fetch(publisherUrl, {
    headers: {
      'User-Agent': BROWSER_UA,
      Accept: 'text/html,application/xhtml+xml'
    },
    redirect: 'follow',
    signal: AbortSignal.timeout(4500)
  });

  if (!res.ok) return { image: '', description: '' };
  const contentType = String(res.headers.get('content-type') || '').toLowerCase();
  if (contentType && !contentType.includes('html')) {
    return { image: '', description: '' };
  }

  const fullHtml = await res.text();
  const headSlice = fullHtml.slice(0, 90000);

  const rawImg =
    extractMetaContent(headSlice, 'property', 'og:image') ||
    extractMetaContent(headSlice, 'property', 'og:image:secure_url') ||
    extractMetaContent(headSlice, 'property', 'og:image:url') ||
    extractMetaContent(headSlice, 'name', 'twitter:image') ||
    extractMetaContent(headSlice, 'name', 'twitter:image:src');

  let resolvedImage = '';
  if (rawImg) {
    try {
      const candidate = new URL(rawImg, res.url || publisherUrl).href;
      if (isValidNewsPhotoUrl(candidate)) {
        resolvedImage = candidate;
      }
    } catch (_e) {
      resolvedImage = '';
    }
  }

  const rawMetaDesc =
    extractMetaContent(headSlice, 'property', 'og:description') ||
    extractMetaContent(headSlice, 'name', 'description');
  const cleanDesc = rawMetaDesc ? stripHtmlTags(rawMetaDesc) : '';

  return { image: resolvedImage, description: cleanDesc };
}

function inferOpticalCategory(title) {
  const t = title.toLowerCase();
  if (t.includes('sol') || t.includes('uv') || t.includes('verano') || t.includes('radiacion')) {
    return 'Protección Solar';
  }
  if (t.includes('contacto') || t.includes('cornea')) {
    return 'Lentes de Contacto';
  }
  if (t.includes('miopia') || t.includes('astigmatismo') || t.includes('ojo') || t.includes('pantalla') || t.includes('visual') || t.includes('oftalmo') || t.includes('vista')) {
    return 'Salud Visual';
  }
  return 'Lentes y Óptica';
}

function formatSpanishShortDate(d) {
  if (!d || Number.isNaN(d.getTime())) return 'Esta semana';
  const months = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
  return `${String(d.getDate()).padStart(2, '0')} ${months[d.getMonth()]} ${d.getFullYear()}`;
}

async function getSavedNewsQuery() {
  try {
    const res = await pool.query(`SELECT value FROM app_settings WHERE key = 'google_news_query' LIMIT 1`);
    return res.rowCount > 0 && res.rows[0].value.trim() ? res.rows[0].value.trim() : DEFAULT_NEWS_QUERY;
  } catch (_e) {
    return DEFAULT_NEWS_QUERY;
  }
}

async function saveNewsQuery(queryStr) {
  const clean = sanitizeNoLongDashes(queryStr || DEFAULT_NEWS_QUERY) || DEFAULT_NEWS_QUERY;
  await pool.query(
    `INSERT INTO app_settings (key, value, updated_at)
     VALUES ('google_news_query', $1, NOW())
     ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()`,
    [clean]
  );
  return clean;
}

/* Automatically deletes external Google News older than 7 days to save PostgreSQL storage */
async function purgeExpiredGoogleNews() {
  if (!dbState.connected) return 0;
  const delRes = await pool.query(
    `DELETE FROM blog_articles
     WHERE is_external = TRUE
       AND created_at < NOW() - INTERVAL '7 days'`
  );
  if (delRes.rowCount > 0) {
    console.log(`[Google News] Auto-limpieza: ${delRes.rowCount} noticias con mas de 7 dias eliminadas de PostgreSQL.`);
  }
  return delRes.rowCount;
}

async function syncGoogleOpticalNews(customQuery = null, maxItems = 9) {
  if (!dbState.connected) {
    throw new Error('PostgreSQL aun no esta conectado.');
  }

  // 1) First purge any news older than 7 days
  const deletedOldCount = await purgeExpiredGoogleNews();

  // 2) Load already-resolved external news from DB so we avoid redundant decodes on periodic syncs
  const existingMap = new Map();
  try {
    const existingRes = await pool.query(
      `SELECT id, image, source_url, excerpt
       FROM blog_articles
       WHERE is_external = TRUE`
    );
    for (const row of existingRes.rows) {
      existingMap.set(row.id, row);
    }
  } catch (_e) {
    // Non-fatal
  }

  // 3) Fetch only news from the last 7 days using Google News "when:7d" operator
  const baseQuery = customQuery ? await saveNewsQuery(customQuery) : await getSavedNewsQuery();
  const effectiveSearch = /\bwhen:\d+[hdmy]\b/i.test(baseQuery)
    ? baseQuery
    : `(${baseQuery}) when:7d`;

  const rssUrl = `https://news.google.com/rss/search?q=${encodeURIComponent(effectiveSearch)}&hl=es-419&gl=CL&ceid=CL:es-419`;

  const response = await fetch(rssUrl, {
    headers: {
      'User-Agent': BROWSER_UA,
      Accept: 'application/rss+xml, application/xml, text/xml'
    },
    signal: AbortSignal.timeout(8000)
  });

  if (!response.ok) {
    throw new Error(`Google News respondio con HTTP ${response.status}`);
  }

  const xml = await response.text();
  const itemMatches = xml.match(/<item>[\s\S]*?<\/item>/gi) || [];

  const nowMs = Date.now();
  const cutoffMs = nowMs - ONE_WEEK_MS;
  const rawCandidates = [];
  const seenTitles = new Set();

  for (const itemXml of itemMatches) {
    if (rawCandidates.length >= maxItems) break;

    let rawTitle = sanitizeNoLongDashes(extractXmlTag(itemXml, 'title'));
    const link = extractXmlTag(itemXml, 'link');
    const guid = extractXmlTag(itemXml, 'guid');
    const pubDateStr = extractXmlTag(itemXml, 'pubDate');
    let sourceName = sanitizeNoLongDashes(extractXmlTag(itemXml, 'source')) || 'Google News';
    if (/^https?:\/\//i.test(sourceName)) {
      sourceName = sourceName.replace(/^https?:\/\/(?:www\.)?/i, '').replace(/\/+$/, '');
    }
    const rawDesc = stripHtmlTags(extractXmlTag(itemXml, 'description'));
    const rssImage = extractArticleImageFromRssXml(itemXml);

    const parsedDate = pubDateStr ? new Date(pubDateStr) : new Date();
    const pubMs = Number.isNaN(parsedDate.getTime()) ? nowMs : parsedDate.getTime();

    // Strict 7-day freshness guard: skip anything older than 1 week
    if (pubMs < cutoffMs) continue;

    const suffix = ` - ${sourceName}`;
    if (rawTitle.endsWith(suffix)) {
      rawTitle = rawTitle.slice(0, -suffix.length).trim();
    } else {
      const lastDash = rawTitle.lastIndexOf(' - ');
      if (lastDash > 25) {
        if (sourceName === 'Google News') sourceName = rawTitle.slice(lastDash + 3).trim();
        rawTitle = rawTitle.slice(0, lastDash).trim();
      }
    }

    if (!rawTitle || !link) continue;
    const normTitle = rawTitle.toLowerCase();
    if (seenTitles.has(normTitle)) continue;
    seenTitles.add(normTitle);

    const hashId = 'gnews-' + crypto.createHash('md5').update(normTitle).digest('hex').slice(0, 10);

    rawCandidates.push({
      hashId,
      rawTitle,
      normTitle,
      link,
      guid,
      sourceName,
      rawDesc,
      rssImage,
      pubMs
    });
  }

  // 4) Resolve publisher URL & real article photo (only if the news article actually has one)
  const parsedItems = await Promise.all(
    rawCandidates.map(async (c) => {
      const prev = existingMap.get(c.hashId);
      const alreadyDecodedUrl =
        prev && prev.source_url && !/^https?:\/\/news\.google\.com\//i.test(prev.source_url)
          ? prev.source_url
          : '';

      let finalUrl = alreadyDecodedUrl || c.link;
      let articleImage = c.rssImage || (prev && isValidNewsPhotoUrl(prev.image) ? prev.image : '');
      let publisherDesc = '';

      if (!alreadyDecodedUrl) {
        try {
          const decodedUrl = await decodeGoogleNewsPublisherUrl(c.guid);
          if (decodedUrl) {
            finalUrl = decodedUrl;
            if (!articleImage) {
              const meta = await fetchPublisherArticlePhotoAndDesc(decodedUrl);
              if (meta.image) articleImage = meta.image;
              if (meta.description) publisherDesc = meta.description;
            }
          }
        } catch (_e) {
          // Leave image empty if publisher unreachable or has no photo
        }
      }

      let excerpt = publisherDesc || c.rawDesc;
      if (!excerpt || excerpt.toLowerCase().startsWith(c.normTitle.slice(0, 24))) {
        excerpt =
          prev && prev.excerpt && !prev.excerpt.toLowerCase().startsWith('noticia reciente publicada por')
            ? prev.excerpt
            : `Noticia reciente publicada por ${c.sourceName} sobre lentes, cuidado ocular y salud visual.`;
      }
      if (excerpt.length > 230) {
        excerpt = excerpt.slice(0, 227).trim() + '...';
      }

      return {
        id: c.hashId,
        title: c.rawTitle.slice(0, 235),
        category: inferOpticalCategory(c.rawTitle),
        readTime: '3 min',
        author: `${c.sourceName} · Vía Google News`,
        date: formatSpanishShortDate(new Date(c.pubMs)),
        image: articleImage || '',
        excerpt,
        content: `${excerpt}\n\nFuente verificada a través de Google News (${c.sourceName}). Esta noticia se mantiene publicada durante 7 días y luego se limpia automáticamente para optimizar la base de datos.`,
        sourceUrl: finalUrl,
        sourceName: c.sourceName,
        createdAtIso: new Date(c.pubMs).toISOString()
      };
    })
  );

  let insertedOrUpdated = 0;
  for (const art of parsedItems) {
    await pool.query(
      `INSERT INTO blog_articles (
         id, title, category, read_time, author, publish_date, image, status,
         excerpt, content, source_url, source_name, is_external, created_at
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,'published',$8,$9,$10,$11,TRUE,$12)
       ON CONFLICT (id) DO UPDATE SET
         title = EXCLUDED.title,
         category = EXCLUDED.category,
         author = EXCLUDED.author,
         publish_date = EXCLUDED.publish_date,
         image = CASE WHEN EXCLUDED.image <> '' THEN EXCLUDED.image ELSE blog_articles.image END,
         excerpt = EXCLUDED.excerpt,
         content = EXCLUDED.content,
         source_url = EXCLUDED.source_url,
         source_name = EXCLUDED.source_name,
         is_external = TRUE,
         created_at = EXCLUDED.created_at`,
      [
        art.id,
        art.title,
        art.category,
        art.readTime,
        art.author,
        art.date,
        art.image || '',
        art.excerpt,
        art.content,
        art.sourceUrl,
        art.sourceName,
        art.createdAtIso
      ]
    );
    insertedOrUpdated += 1;
  }

  await pool.query(
    `INSERT INTO app_settings (key, value, updated_at)
     VALUES ('google_news_last_sync', $1, NOW())
     ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()`,
    [new Date().toISOString()]
  );

  const withPhotos = parsedItems.filter((i) => Boolean(i.image)).length;
  console.log(`[Google News] ${insertedOrUpdated} noticias recientes (<= 7 dias) activas en PostgreSQL (${withPhotos} con foto real).`);
  return { count: insertedOrUpdated, withPhotos, deletedOldCount, query: baseQuery };
}

function startAutoGoogleNewsScheduler() {
  // Initial cleanup + sync on startup
  setTimeout(() => {
    if (dbState.connected) {
      syncGoogleOpticalNews().catch((err) => {
        console.warn('[Google News Auto-Sync]', err.message);
      });
    }
  }, 1500);

  // Periodic cleanup + refresh every 6 hours (purges >7d rows and loads fresh news)
  setInterval(() => {
    if (dbState.connected) {
      syncGoogleOpticalNews().catch((err) => {
        console.warn('[Google News Auto-Sync]', err.message);
      });
    }
  }, 6 * 60 * 60 * 1000);
}

module.exports = {
  DEFAULT_NEWS_QUERY,
  getSavedNewsQuery,
  purgeExpiredGoogleNews,
  syncGoogleOpticalNews,
  startAutoGoogleNewsScheduler
};
