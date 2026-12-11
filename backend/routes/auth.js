'use strict';

const express = require('express');
const bcrypt = require('bcryptjs');
const { pool, normalizeRut, formatRut } = require('../db/pool');
const { signToken, requireAuth } = require('../middleware/auth');

const router = express.Router();
const ADMIN_EMAIL = 'sebaxchelo@gmail.com';

function mapUserRow(row) {
  return {
    id: row.id,
    name: row.name,
    rut: row.rut || '',
    email: row.email,
    phone: row.phone || '',
    role: row.role,
    branchId: row.branch_id || null
  };
}

router.post('/login', async (req, res) => {
  try {
    const raw = String(req.body.identifier || '').trim();
    const password = String(req.body.password || '');
    if (!raw || !password) {
      return res.status(400).json({ ok: false, error: 'Faltan credenciales.' });
    }

    const lowerEmail = raw.toLowerCase();
    const normRut = normalizeRut(raw);

    const result = await pool.query(
      `SELECT * FROM users
       WHERE LOWER(email) = $1 OR ($2 <> '' AND rut_norm = $2)
       LIMIT 1`,
      [lowerEmail, normRut]
    );

    if (result.rowCount === 0) {
      return res.json({ ok: false, reason: 'not_found', identifier: raw });
    }

    const row = result.rows[0];
    const valid = await bcrypt.compare(password, row.password_hash);
    if (!valid) {
      return res.json({ ok: false, reason: 'wrong_password' });
    }

    const user = mapUserRow(row);
    const token = signToken(user);
    return res.json({ ok: true, token, user });
  } catch (err) {
    console.error('[POST /api/auth/login]', err.message);
    return res.status(500).json({ ok: false, error: 'Error interno al iniciar sesion.' });
  }
});

router.post('/register', async (req, res) => {
  try {
    const name = String(req.body.name || '').trim();
    const cleanEmail = String(req.body.email || '').trim().toLowerCase();
    const phone = String(req.body.phone || '').trim();
    const password = String(req.body.password || '');
    const cleanRut = formatRut(req.body.rut || '');
    const normRut = normalizeRut(cleanRut);

    if (!name || !cleanEmail || !normRut || password.length < 6) {
      return res.status(400).json({ ok: false, error: 'Completa todos los campos requeridos.' });
    }

    const exists = await pool.query(
      `SELECT 1 FROM users WHERE LOWER(email) = $1 OR rut_norm = $2 LIMIT 1`,
      [cleanEmail, normRut]
    );
    if (exists.rowCount > 0) {
      return res.json({ ok: false, reason: 'already_exists' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const role = cleanEmail === ADMIN_EMAIL ? 'admin' : 'customer';
    const id = 'u-' + Date.now();

    const inserted = await pool.query(
      `INSERT INTO users (id, name, rut, rut_norm, email, password_hash, phone, role, branch_id)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,NULL)
       RETURNING *`,
      [id, name, cleanRut, normRut, cleanEmail, passwordHash, phone, role]
    );

    const user = mapUserRow(inserted.rows[0]);
    const token = signToken(user);
    return res.status(201).json({ ok: true, token, user });
  } catch (err) {
    console.error('[POST /api/auth/register]', err.message);
    return res.status(500).json({ ok: false, error: 'Error interno al registrar usuario.' });
  }
});

router.get('/me', requireAuth, async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM users WHERE id = $1 LIMIT 1', [req.user.id]);
    if (result.rowCount === 0) {
      return res.status(404).json({ ok: false, error: 'Usuario no encontrado.' });
    }
    return res.json({ ok: true, user: mapUserRow(result.rows[0]) });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
});

module.exports = { router, mapUserRow };
