'use strict';

const express = require('express');
const { pool, formatRut } = require('../db/pool');
const { requireAuth, requireStaff, requireAdmin } = require('../middleware/auth');
const {
  buildGoogleCalendarTemplateUrl,
  handleAppointmentCreated,
  handleAppointmentCancelled
} = require('../services/notifications');

const router = express.Router();

function toIsoDate(val) {
  if (!val) return '';
  if (val instanceof Date) return val.toISOString().slice(0, 10);
  return String(val).slice(0, 10);
}

function mapAppointmentRow(row) {
  return {
    id: row.id,
    branchId: row.branch_id,
    professionalId: row.professional_id || '',
    professionalName: row.professional_name || 'Equipo Clínico Sucursal',
    serviceId: row.service_id,
    serviceName: row.service_name,
    date: toIsoDate(row.appointment_date),
    time: row.appointment_time,
    patientName: row.patient_name,
    patientRut: row.patient_rut || '',
    patientEmail: row.patient_email,
    patientPhone: row.patient_phone || '',
    notes: row.notes || '',
    status: row.status,
    emailNotified: Boolean(row.email_notified),
    googleEventId: row.google_event_id || '',
    createdAt: row.created_at
  };
}

/* ---------------- Professionals CRUD & Schedule ---------------- */
router.post('/professionals', requireAdmin, async (req, res) => {
  try {
    const p = req.body || {};
    const id = p.id || ('prof-' + Date.now().toString().slice(-5));
    const result = await pool.query(
      `INSERT INTO professionals (id, name, specialty, email, phone, active)
       VALUES ($1,$2,$3,$4,$5,$6)
       ON CONFLICT (id) DO UPDATE SET
         name = EXCLUDED.name,
         specialty = EXCLUDED.specialty,
         email = EXCLUDED.email,
         phone = EXCLUDED.phone,
         active = EXCLUDED.active
       RETURNING *`,
      [id, String(p.name || '').trim(), String(p.specialty || '').trim(), p.email || '', p.phone || '', p.active !== false]
    );
    return res.json({ ok: true, professional: result.rows[0] });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
});

router.patch('/professionals/:id/active', requireAdmin, async (req, res) => {
  try {
    const result = await pool.query(
      'UPDATE professionals SET active = NOT active WHERE id = $1 RETURNING *',
      [req.params.id]
    );
    if (result.rowCount === 0) return res.status(404).json({ ok: false, error: 'Profesional no encontrado.' });
    return res.json({ ok: true, professional: result.rows[0] });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
});

router.delete('/professionals/:id', requireAdmin, async (req, res) => {
  try {
    await pool.query('DELETE FROM professionals WHERE id = $1', [req.params.id]);
    return res.json({ ok: true });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
});

router.put('/professionals/:id/schedule/:dateIso', requireAdmin, async (req, res) => {
  try {
    const branchId = req.body.branchId ? String(req.body.branchId) : null;
    const slots = Array.isArray(req.body.slots) ? [...req.body.slots].sort() : [];
    await pool.query(
      `INSERT INTO professional_schedules (professional_id, schedule_date, branch_id, slots)
       VALUES ($1, $2, $3, $4::jsonb)
       ON CONFLICT (professional_id, schedule_date) DO UPDATE SET
         branch_id = EXCLUDED.branch_id,
         slots = EXCLUDED.slots`,
      [req.params.id, req.params.dateIso, branchId, JSON.stringify(branchId ? slots : [])]
    );
    return res.json({ ok: true });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
});

/* ---------------- Branch Schedules (with Branch Isolation RBAC!) ---------------- */
router.put('/schedules/:branchId/:dateIso', requireStaff, async (req, res) => {
  try {
    const { branchId, dateIso } = req.params;
    if (req.user.role === 'branch' && req.user.branchId !== branchId) {
      return res.status(403).json({ ok: false, error: 'Aislamiento activo: no puedes modificar otra sucursal.' });
    }
    const slots = Array.isArray(req.body.slots) ? [...req.body.slots].sort() : [];
    await pool.query(
      `INSERT INTO branch_schedules (branch_id, schedule_date, slots)
       VALUES ($1, $2, $3::jsonb)
       ON CONFLICT (branch_id, schedule_date) DO UPDATE SET slots = EXCLUDED.slots`,
      [branchId, dateIso, JSON.stringify(slots)]
    );
    return res.json({ ok: true });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
});

/* ---------------- Transactional Appointment Booking ---------------- */
router.post('/appointments', requireAuth, async (req, res) => {
  const client = await pool.connect();
  try {
    const b = req.body || {};
    const branchId = String(b.branchId || '');
    const dateIso = String(b.date || '');
    const time = String(b.time || '');
    const requestedProfId = b.professionalId && b.professionalId !== 'all' ? String(b.professionalId) : null;

    await client.query('BEGIN');

    // Lock / inspect active appointments for this branch + date + time
    const bookedRes = await client.query(
      `SELECT professional_id FROM appointments
       WHERE branch_id = $1 AND appointment_date = $2 AND appointment_time = $3 AND status <> 'cancelada'
       FOR UPDATE`,
      [branchId, dateIso, time]
    );
    const bookedRows = bookedRes.rows;

    // Find active professionals scheduled at this branch + date + time
    const profRes = await client.query(
      `SELECT p.id, p.name
       FROM professionals p
       JOIN professional_schedules ps ON ps.professional_id = p.id
       WHERE p.active = TRUE
         AND ps.schedule_date = $1
         AND ps.branch_id = $2
         AND ps.slots ? $3`,
      [dateIso, branchId, time]
    );

    let chosenProfId = null;
    let chosenProfName = 'Equipo Clínico Sucursal';

    const candidateProfs = requestedProfId
      ? profRes.rows.filter((r) => r.id === requestedProfId)
      : profRes.rows;

    const freeProf = candidateProfs.find(
      (p) => !bookedRows.some((bk) => !bk.professional_id || bk.professional_id === p.id)
    );

    if (freeProf) {
      chosenProfId = freeProf.id;
      chosenProfName = freeProf.name;
    } else if (!requestedProfId) {
      // Check branch-level manual slots
      const brSched = await client.query(
        `SELECT 1 FROM branch_schedules WHERE branch_id = $1 AND schedule_date = $2 AND slots ? $3`,
        [branchId, dateIso, time]
      );
      if (brSched.rowCount === 0) {
        await client.query('ROLLBACK');
        return res.json({ ok: false, reason: 'slot_disabled' });
      }
      if (bookedRows.length > 0) {
        await client.query('ROLLBACK');
        return res.json({ ok: false, reason: 'slot_taken' });
      }
    } else {
      await client.query('ROLLBACK');
      return res.json({ ok: false, reason: 'slot_taken' });
    }

    const aptId = 'apt-' + Date.now().toString().slice(-6);
    const inserted = await client.query(
      `INSERT INTO appointments (
         id, branch_id, professional_id, professional_name, service_id, service_name,
         appointment_date, appointment_time, patient_name, patient_rut, patient_email,
         patient_phone, notes, status
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,'confirmada')
       RETURNING *`,
      [
        aptId,
        branchId,
        chosenProfId,
        chosenProfName,
        String(b.serviceId || 'evaluacion-visual'),
        String(b.serviceName || 'Evaluación Visual / Receta'),
        dateIso,
        time,
        String(b.patientName || '').trim(),
        formatRut(b.patientRut || ''),
        String(b.patientEmail || '').trim().toLowerCase(),
        String(b.patientPhone || '').trim(),
        String(b.notes || '').trim()
      ]
    );

    await client.query('COMMIT');
    const mappedApt = mapAppointmentRow(inserted.rows[0]);

    const brRes = await pool.query('SELECT * FROM branches WHERE id = $1 LIMIT 1', [branchId]);
    const branchRow = brRes.rowCount > 0 ? brRes.rows[0] : null;
    mappedApt.calendarUrl = buildGoogleCalendarTemplateUrl(mappedApt, branchRow);

    // Fire email + Google Calendar sync asynchronously so booking feels instant
    handleAppointmentCreated(mappedApt).catch((err) => {
      console.error('[Notificacion Cita Error]', err.message);
    });

    return res.status(201).json({ ok: true, appointment: mappedApt });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('[POST /api/appointments]', err.message);
    return res.status(500).json({ ok: false, error: err.message });
  } finally {
    client.release();
  }
});

router.patch('/appointments/:id/status', requireAuth, async (req, res) => {
  try {
    const status = req.body.status === 'cancelada' ? 'cancelada' : 'confirmada';
    const existing = await pool.query('SELECT * FROM appointments WHERE id = $1', [req.params.id]);
    if (existing.rowCount === 0) {
      return res.status(404).json({ ok: false, error: 'Cita no encontrada.' });
    }
    const apt = existing.rows[0];

    const isOwner = req.user.email && apt.patient_email.toLowerCase() === req.user.email.toLowerCase();
    const isAdmin = req.user.role === 'admin';
    const isSameBranch = req.user.role === 'branch' && req.user.branchId === apt.branch_id;

    if (!isOwner && !isAdmin && !isSameBranch) {
      return res.status(403).json({ ok: false, error: 'No autorizado para modificar esta cita.' });
    }

    const updated = await pool.query(
      'UPDATE appointments SET status = $1 WHERE id = $2 RETURNING *',
      [status, req.params.id]
    );
    if (status === 'cancelada') {
      handleAppointmentCancelled(apt).catch((err) => {
        console.error('[Notificacion Cancelacion Error]', err.message);
      });
    }
    return res.json({ ok: true, appointment: mapAppointmentRow(updated.rows[0]) });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
});

module.exports = { router, mapAppointmentRow, toIsoDate };
