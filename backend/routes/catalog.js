'use strict';

const express = require('express');
const { pool } = require('../db/pool');
const { requireAdmin } = require('../middleware/auth');

const router = express.Router();

function mapProductRow(row) {
  return {
    id: row.id,
    sku: row.sku,
    name: row.name,
    category: row.category,
    distributor: row.distributor || '',
    price: Number(row.price) || 0,
    image: row.image || '',
    colors: Array.isArray(row.colors) ? row.colors : [],
    size: row.size || '',
    measurements: row.measurements || '',
    shape: row.shape || '',
    material: row.material || '',
    gender: row.gender || 'Unisex',
    lensType: row.lens_type || '',
    uvProtection: row.uv_protection || '',
    contactType: row.contact_type || '',
    replacement: row.replacement || '',
    contactMaterial: row.contact_material || '',
    waterContent: row.water_content || '',
    featured: Boolean(row.featured),
    visible: row.visible !== false,
    badge: row.badge || '',
    description: row.description || ''
  };
}

router.get('/', async (req, res) => {
  try {
    const isAdmin = req.user && req.user.role === 'admin';
    const sql = isAdmin
      ? 'SELECT * FROM products ORDER BY created_at DESC'
      : 'SELECT * FROM products WHERE visible = TRUE ORDER BY created_at DESC';
    const result = await pool.query(sql);
    return res.json({ ok: true, products: result.rows.map(mapProductRow) });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
});

router.post('/', requireAdmin, async (req, res) => {
  try {
    const p = req.body || {};
    const id = p.id || ('p-' + Date.now());
    const result = await pool.query(
      `INSERT INTO products (
         id, sku, name, category, distributor, price, image, colors, size, measurements,
         shape, material, gender, lens_type, uv_protection, contact_type, replacement,
         contact_material, water_content, featured, visible, badge, description
       ) VALUES (
         $1,$2,$3,$4,$5,$6,$7,$8::jsonb,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23
       )
       ON CONFLICT (id) DO UPDATE SET
         sku = EXCLUDED.sku,
         name = EXCLUDED.name,
         category = EXCLUDED.category,
         distributor = EXCLUDED.distributor,
         price = EXCLUDED.price,
         image = EXCLUDED.image,
         colors = EXCLUDED.colors,
         size = EXCLUDED.size,
         measurements = EXCLUDED.measurements,
         shape = EXCLUDED.shape,
         material = EXCLUDED.material,
         gender = EXCLUDED.gender,
         lens_type = EXCLUDED.lens_type,
         uv_protection = EXCLUDED.uv_protection,
         contact_type = EXCLUDED.contact_type,
         replacement = EXCLUDED.replacement,
         contact_material = EXCLUDED.contact_material,
         water_content = EXCLUDED.water_content,
         featured = EXCLUDED.featured,
         visible = EXCLUDED.visible,
         badge = EXCLUDED.badge,
         description = EXCLUDED.description
       RETURNING *`,
      [
        id,
        String(p.sku || '').trim(),
        String(p.name || '').trim(),
        p.category || 'opticos',
        p.distributor || '',
        Number(p.price) || 0,
        p.image || '',
        JSON.stringify(Array.isArray(p.colors) ? p.colors : []),
        p.size || '',
        p.measurements || '',
        p.shape || '',
        p.material || '',
        p.gender || 'Unisex',
        p.lensType || '',
        p.uvProtection || '',
        p.contactType || '',
        p.replacement || '',
        p.contactMaterial || '',
        p.waterContent || '',
        Boolean(p.featured),
        p.visible !== false,
        p.badge || '',
        p.description || ''
      ]
    );
    return res.json({ ok: true, product: mapProductRow(result.rows[0]) });
  } catch (err) {
    console.error('[POST /api/products]', err.message);
    return res.status(500).json({ ok: false, error: err.message });
  }
});

router.patch('/:id/visibility', requireAdmin, async (req, res) => {
  try {
    const result = await pool.query(
      'UPDATE products SET visible = NOT visible WHERE id = $1 RETURNING *',
      [req.params.id]
    );
    if (result.rowCount === 0) return res.status(404).json({ ok: false, error: 'Producto no encontrado.' });
    return res.json({ ok: true, product: mapProductRow(result.rows[0]) });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
});

router.delete('/:id', requireAdmin, async (req, res) => {
  try {
    await pool.query('DELETE FROM products WHERE id = $1', [req.params.id]);
    return res.json({ ok: true });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
});

module.exports = { router, mapProductRow };
