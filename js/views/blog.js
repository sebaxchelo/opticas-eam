/* ==========================================================================
   ÓPTICAS EAM | Clinical & Automated Optical News Blog View (RF-13)
   ========================================================================== */

(function (global) {
  'use strict';

  const U = () => global.EAM_UTILS;
  const S = () => global.EAM_STORE;

  function openArticleModal(articleId) {
    const u = U();
    const article = S().getState().blogArticles.find((a) => a.id === articleId);
    if (!article) return;

    u.openModal(`
      <div style="padding:clamp(1.5rem,3.5vw,2.75rem);">
        <div style="display:flex;flex-wrap:wrap;gap:0.65rem;align-items:center;margin-bottom:1rem;">
          <span class="badge badge-olive">${u.escapeHtml(article.category)}</span>
          ${article.isExternal ? `<span class="badge badge-havana">Google News · ${u.escapeHtml(article.sourceName || 'Prensa')}</span>` : ''}
          <span style="font-size:0.8rem;color:var(--ink-muted);">${u.escapeHtml(article.date)} · ${u.escapeHtml(article.readTime)} de lectura</span>
        </div>
        <h2 class="serif" style="font-size:clamp(1.85rem,3vw,2.5rem);line-height:1.1;margin-bottom:0.75rem;">${u.escapeHtml(article.title)}</h2>
        <p style="font-size:0.84rem;color:var(--ink-muted);margin-bottom:1.5rem;">${u.escapeHtml(article.author)}</p>
        ${article.image && String(article.image).trim() ? `
          <div style="width:100%;aspect-ratio:16/9;max-height:360px;border-radius:var(--radius-md);overflow:hidden;margin-bottom:1.5rem;">
            <img src="${u.escapeHtml(article.image)}" alt="${u.escapeHtml(article.title)}" style="width:100%;height:100%;object-fit:cover;" loading="lazy" onerror="this.parentElement.remove()" />
          </div>
        ` : ''}
        <p style="font-size:1.05rem;font-weight:500;color:var(--ink-primary);line-height:1.7;margin-bottom:1rem;">${u.escapeHtml(article.excerpt)}</p>
        <p style="font-size:0.96rem;color:var(--ink-secondary);line-height:1.8;white-space:pre-line;">${u.escapeHtml(article.content)}</p>

        <div style="margin-top:2rem;padding-top:1.25rem;border-top:1px solid var(--border-hairline);display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:1rem;">
          <span style="font-size:0.82rem;color:var(--ink-muted);">
            ${article.isExternal ? `Noticia sincronizada automáticamente desde Google News (${u.escapeHtml(article.sourceName || 'Fuente externa')}).` : 'Artículo editorial publicado por Ópticas EAM.'}
          </span>
          <div style="display:flex;flex-wrap:wrap;gap:0.65rem;">
            ${article.sourceUrl ? `
              <a href="${u.escapeHtml(article.sourceUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-olive btn-sm">
                Leer noticia completa en la fuente →
              </a>
            ` : ''}
            <a href="#agendar" class="btn btn-primary btn-sm" onclick="window.EAM_UTILS.closeModal()">Agendar Evaluación</a>
          </div>
        </div>
      </div>
    `);
  }

  function renderBlogView(container) {
    const u = U();
    const published = S().getState().blogArticles.filter((a) => a.status === 'published');

    container.innerHTML = `
      <section class="catalog-hero fade-in">
        <div class="container">
          <span class="eyebrow">Actualidad Automática Google News · Salud Visual</span>
          <h1 class="display-title">Blog y <em>Noticias Ópticas</em></h1>
          <p class="section-subtitle">
            Noticias actualizadas automáticamente desde Google sobre lentes, tendencias ópticas y cuidado visual, junto a guías clínicas de nuestro equipo.
          </p>
        </div>
      </section>

      <section class="section">
        <div class="container">
          <div class="blog-grid">
            ${published.map((a) => `
              <article class="blog-card">
                ${a.image && String(a.image).trim() ? `
                  <div class="blog-card-img">
                    <img src="${u.escapeHtml(a.image)}" alt="${u.escapeHtml(a.title)}" loading="lazy" onerror="this.parentElement.remove()" />
                  </div>
                ` : ''}
                <div class="blog-card-body">
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:0.4rem;flex-wrap:wrap;font-size:0.74rem;color:var(--ink-muted);">
                    <div style="display:flex;gap:0.35rem;flex-wrap:wrap;">
                      <span class="badge badge-olive">${u.escapeHtml(a.category)}</span>
                      ${a.isExternal ? `<span class="badge badge-havana">${u.escapeHtml(a.sourceName || 'Google News')}</span>` : ''}
                    </div>
                    <span>${u.escapeHtml(a.date)}</span>
                  </div>
                  <h3>${u.escapeHtml(a.title)}</h3>
                  <p>${u.escapeHtml(a.excerpt)}</p>
                  <div style="display:flex;gap:0.5rem;flex-wrap:wrap;margin-top:0.4rem;">
                    <button type="button" class="btn btn-secondary btn-sm" data-open-art="${a.id}">Ver resumen</button>
                    ${a.sourceUrl ? `<a href="${u.escapeHtml(a.sourceUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-ghost btn-sm" style="color:var(--accent-havana);">Ir a la noticia →</a>` : ''}
                  </div>
                </div>
              </article>
            `).join('')}
          </div>
        </div>
      </section>
    `;

    container.querySelectorAll('[data-open-art]').forEach((btn) => {
      btn.addEventListener('click', () => openArticleModal(btn.getAttribute('data-open-art')));
    });
  }

  global.EAM_BLOG = {
    render: renderBlogView,
    openArticleModal
  };
})(window);
