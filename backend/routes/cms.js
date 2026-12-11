'use strict';

const express = require('express');
const { pool } = require('../db/pool');
const { getUpcomingWeekDates, seedInitialData } = require('../db/init');
const { requireAdmin } = require('../middleware/auth');
const { mapUserRow } = require('./auth');
const { mapProductRow } = require('./catalog');
const { mapAppointmentRow, toIsoDate } = require('./scheduling');
const { getEffectiveIntegrationConfig } = require('../services/notifications');
const { getSavedNewsQuery } = require('../services/googleNews');

const router = express.Router();

function mapBranchRow(r) {
  return {
    id: r.id,
    name: r.name,
    city: r.city,
    address: r.address,
    hours: r.hours || '',
    phone: r.phone || '',
    whatsapp: r.whatsapp || '',
    managerEmail: r.manager_email || '',
    mapEmbed: r.map_embed || '',
    mapsUrl: r.maps_url || ''
  };
}

function mapReviewRow(r) {
  return {
    id: r.id,
    author: r.author,
    branch: r.branch || '',
    rating: Number(r.rating) || 5,
    date: r.review_date || 'Reciente',
    source: r.source || 'Google Business Profile',
    text: r.text,
    visible: Boolean(r.visible),
    featured: Boolean(r.featured)
  };
}

function mapBlogRow(r) {
  return {
    id: r.id,
    title: r.title,
    category: r.category,
    readTime: r.read_time || '4 min',
    author: r.author || 'Equipo Clínico Ópticas EAM',
    date: r.publish_date || '',
    image: r.image || '',
    status: r.status,
    excerpt: r.excerpt,
    content: r.content,
    sourceUrl: r.source_url || '',
    sourceName: r.source_name || '',
    isExternal: Boolean(r.is_external)
  };
}

function mapLeadRow(r) {
  return {
    id: r.id,
    type: r.type,
    name: r.name,
    company: r.company || '',
    email: r.email,
    phone: r.phone || '',
    employees: r.employees || '',
    city: r.city || '',
    message: r.message || '',
    status: r.status,
    createdAt: r.created_at
  };
}

/* GET /api/bootstrap: hydrates the frontend from PostgreSQL in one fast call */
router.get('/bootstrap', async (req, res) => {
  try {
    const upcomingDays = getUpcomingWeekDates();
    const isAdmin = req.user && req.user.role === 'admin';
    const isBranch = req.user && req.user.role === 'branch';

    const [
      branchesRes,
      productsRes,
      profsRes,
      profSchedRes,
      branchSchedRes,
      aptsRes,
      reviewsRes,
      blogRes
    ] = await Promise.all([
      pool.query('SELECT * FROM branches ORDER BY CASE id WHEN \'balmaceda\' THEN 1 WHEN \'concha-3930\' THEN 2 WHEN \'san-bernardo\' THEN 3 ELSE 4 END'),
      pool.query('SELECT * FROM products ORDER BY created_at DESC'),
      pool.query('SELECT * FROM professionals ORDER BY created_at ASC'),
      pool.query('SELECT * FROM professional_schedules'),
      pool.query('SELECT * FROM branch_schedules'),
      pool.query('SELECT * FROM appointments ORDER BY created_at DESC'),
      pool.query('SELECT * FROM reviews ORDER BY created_at DESC'),
      pool.query('SELECT * FROM blog_articles ORDER BY created_at DESC')
    ]);

    // Assemble professional weekly schedules
    const profSchedByProf = {};
    profSchedRes.rows.forEach((r) => {
      const iso = toIsoDate(r.schedule_date);
      if (!profSchedByProf[r.professional_id]) profSchedByProf[r.professional_id] = {};
      profSchedByProf[r.professional_id][iso] = {
        branchId: r.branch_id || '',
        slots: Array.isArray(r.slots) ? r.slots : []
      };
    });

    const professionals = profsRes.rows.map((p) => {
      const weeklySchedule = {};
      upcomingDays.forEach((d) => {
        weeklySchedule[d.iso] = (profSchedByProf[p.id] && profSchedByProf[p.id][d.iso]) || { branchId: '', slots: [] };
      });
      return {
        id: p.id,
        name: p.name,
        specialty: p.specialty,
        email: p.email || '',
        phone: p.phone || '',
        active: p.active !== false,
        weeklySchedule
      };
    });

    // Assemble branch schedules
    const schedules = {};
    branchesRes.rows.forEach((b) => { schedules[b.id] = {}; });
    branchSchedRes.rows.forEach((r) => {
      const iso = toIsoDate(r.schedule_date);
      if (!schedules[r.branch_id]) schedules[r.branch_id] = {};
      schedules[r.branch_id][iso] = Array.isArray(r.slots) ? r.slots : [];
    });

    // Current authenticated user + RBAC-scoped admin data
    let currentUser = null;
    if (req.user && req.user.id) {
      const meRes = await pool.query('SELECT * FROM users WHERE id = $1 LIMIT 1', [req.user.id]);
      if (meRes.rowCount > 0) currentUser = mapUserRow(meRes.rows[0]);
    }

    const effCfg = await getEffectiveIntegrationConfig();
    let leads = [];
    let staffUsers = [];
    let integrations = null;
    if (isAdmin) {
      const [leadsRes, usersRes, newsQuery] = await Promise.all([
        pool.query('SELECT * FROM leads ORDER BY created_at DESC'),
        pool.query('SELECT * FROM users ORDER BY created_at ASC'),
        getSavedNewsQuery()
      ]);
      leads = leadsRes.rows.map(mapLeadRow);
      staffUsers = usersRes.rows.map(mapUserRow);
      integrations = {
        emailConfigured: effCfg.emailConfigured,
        hasAppPassword: effCfg.hasAppPassword,
        gmailUser: effCfg.gmailUser,
        notifyEmail: effCfg.notifyEmail,
        googleOAuthConfigured: effCfg.googleOAuthConfigured,
        googleCalendarConnected: effCfg.googleCalendarConnected,
        googleRedirectUri: effCfg.googleRedirectUri,
        newsQuery
      };
    } else if (currentUser) {
      staffUsers = [currentUser];
    }

    // Scope appointments details cleanly for privacy while keeping slot occupancy intact
    const appointments = aptsRes.rows.map((row) => {
      const mapped = mapAppointmentRow(row);
      if (isAdmin) return mapped;
      if (isBranch && req.user.branchId === mapped.branchId) return mapped;
      if (currentUser && currentUser.email.toLowerCase() === mapped.patientEmail.toLowerCase()) return mapped;
      // Public visitors only need branch/date/time/professionalId/status to block taken slots!
      return {
        id: mapped.id,
        branchId: mapped.branchId,
        professionalId: mapped.professionalId,
        professionalName: mapped.professionalName,
        serviceId: mapped.serviceId,
        serviceName: mapped.serviceName,
        date: mapped.date,
        time: mapped.time,
        patientName: 'Reservado',
        patientRut: '',
        patientEmail: '',
        patientPhone: '',
        notes: '',
        status: mapped.status
      };
    });

    return res.json({
      ok: true,
      upcomingDays,
      branches: branchesRes.rows.map(mapBranchRow),
      products: (isAdmin ? productsRes.rows : productsRes.rows.filter((p) => p.visible !== false)).map(mapProductRow),
      professionals,
      schedules,
      appointments,
      reviews: (isAdmin ? reviewsRes.rows : reviewsRes.rows.filter((r) => r.visible !== false)).map(mapReviewRow),
      blogArticles: (isAdmin ? blogRes.rows : blogRes.rows.filter((a) => a.status === 'published')).map(mapBlogRow),
      leads,
      users: staffUsers,
      integrations,
      publicContactEmail: effCfg.notifyEmail,
      currentUser
    });
  } catch (err) {
    console.error('[GET /api/bootstrap]', err.message);
    return res.status(500).json({ ok: false, error: err.message });
  }
});

/* ---------------- Leads (Operativos Empresas) ---------------- */
router.post('/leads', async (req, res) => {
  try {
    const l = req.body || {};
    const id = 'lead-' + Date.now().toString().slice(-5);
    const inserted = await pool.query(
      `INSERT INTO leads (id, type, name, company, email, phone, employees, city, message, status)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,'pendiente')
       RETURNING *`,
      [
        id,
        l.type || 'operativo-empresa',
        String(l.name || '').trim(),
        String(l.company || '').trim(),
        String(l.email || '').trim(),
        String(l.phone || '').trim(),
        String(l.employees || '').trim(),
        String(l.city || '').trim(),
        String(l.message || '').trim()
      ]
    );
    return res.status(201).json({ ok: true, lead: mapLeadRow(inserted.rows[0]) });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
});

router.patch('/leads/:id/status', requireAdmin, async (req, res) => {
  try {
    const status = String(req.body.status || 'pendiente');
    await pool.query('UPDATE leads SET status = $1 WHERE id = $2', [status, req.params.id]);
    return res.json({ ok: true });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
});

/* ---------------- Google Reviews ---------------- */
router.post('/reviews', requireAdmin, async (req, res) => {
  try {
    const r = req.body || {};
    const id = 'rev-' + Date.now().toString().slice(-5);
    const inserted = await pool.query(
      `INSERT INTO reviews (id, author, branch, rating, review_date, source, text, visible, featured)
       VALUES ($1,$2,$3,$4,'Reciente','Google Business Profile',$5,TRUE,TRUE)
       RETURNING *`,
      [id, String(r.author || '').trim(), r.branch || 'Sucursal Puente Alto Balmaceda', Number(r.rating) || 5, String(r.text || '').trim()]
    );
    return res.status(201).json({ ok: true, review: mapReviewRow(inserted.rows[0]) });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
});

router.patch('/reviews/:id/visibility', requireAdmin, async (req, res) => {
  try {
    await pool.query('UPDATE reviews SET visible = NOT visible WHERE id = $1', [req.params.id]);
    return res.json({ ok: true });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
});

/* ---------------- Clinical Blog ---------------- */
router.post('/blog', requireAdmin, async (req, res) => {
  try {
    const a = req.body || {};
    const id = a.id || ('art-' + Date.now().toString().slice(-5));
    const inserted = await pool.query(
      `INSERT INTO blog_articles (id, title, category, read_time, author, publish_date, image, status, excerpt, content)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
       ON CONFLICT (id) DO UPDATE SET
         title = EXCLUDED.title,
         category = EXCLUDED.category,
         read_time = EXCLUDED.read_time,
         author = EXCLUDED.author,
         publish_date = EXCLUDED.publish_date,
         image = EXCLUDED.image,
         status = EXCLUDED.status,
         excerpt = EXCLUDED.excerpt,
         content = EXCLUDED.content
       RETURNING *`,
      [
        id,
        String(a.title || '').trim(),
        String(a.category || 'Optometría Clínica').trim(),
        a.readTime || '4 min',
        a.author || 'Equipo Clínico Ópticas EAM',
        a.date || 'Dic 2026',
        a.image || '',
        a.status || 'draft',
        String(a.excerpt || '').trim(),
        String(a.content || '').trim()
      ]
    );
    return res.json({ ok: true, article: mapBlogRow(inserted.rows[0]) });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
});

router.patch('/blog/:id/status', requireAdmin, async (req, res) => {
  try {
    await pool.query('UPDATE blog_articles SET status = $1 WHERE id = $2', [req.body.status || 'draft', req.params.id]);
    return res.json({ ok: true });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
});

router.delete('/blog/:id', requireAdmin, async (req, res) => {
  try {
    await pool.query('DELETE FROM blog_articles WHERE id = $1', [req.params.id]);
    return res.json({ ok: true });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
});

/* ---------------- Admin Demo Reset ---------------- */
router.post('/admin/reset', requireAdmin, async (_req, res) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('TRUNCATE appointments, products, leads, reviews, blog_articles, professional_schedules, professionals, branch_schedules RESTART IDENTITY CASCADE');
    await seedInitialData(client);
    await client.query('COMMIT');
    return res.json({ ok: true });
  } catch (err) {
    await client.query('ROLLBACK');
    return res.status(500).json({ ok: false, error: err.message });
  } finally {
    client.release();
  }
});

module.exports = { router };
