'use strict';

const path = require('path');
const dotenv = require('dotenv');
const nodemailer = require('nodemailer');
const { pool } = require('../db/pool');

const ENV_PATH = path.join(__dirname, '..', '.env');
const TIMEZONE = 'America/Santiago';

const SERVICE_DURATION_MINUTES = {
  'evaluacion-visual': 35,
  'control-contacto': 25,
  'retiro-ajuste': 15
};

function readRawEnvDefaults() {
  dotenv.config({ path: ENV_PATH, override: true });
  const envGmailUser = String(process.env.GMAIL_USER || 'sebaxchelo@gmail.com').trim();
  const envNotifyEmail = String(process.env.NOTIFY_EMAIL || envGmailUser || 'sebaxchelo@gmail.com').trim();
  const envGmailPass = String(process.env.GMAIL_APP_PASSWORD || '').replace(/\s+/g, '');

  const googleClientId = String(process.env.GOOGLE_CLIENT_ID || '').trim();
  const googleClientSecret = String(process.env.GOOGLE_CLIENT_SECRET || '').trim();
  const googleRedirectUri = String(process.env.GOOGLE_REDIRECT_URI || 'http://localhost:5500/api/google/callback').trim();
  const googleCalendarId = String(process.env.GOOGLE_CALENDAR_ID || 'primary').trim();
  const envRefreshToken = String(process.env.GOOGLE_REFRESH_TOKEN || '').trim();

  return {
    envGmailUser,
    envNotifyEmail,
    envGmailPass,
    googleClientId,
    googleClientSecret,
    googleRedirectUri,
    googleCalendarId,
    envRefreshToken
  };
}

async function getDbSettingsMap() {
  try {
    const res = await pool.query(
      `SELECT key, value FROM app_settings
       WHERE key IN ('notify_email', 'gmail_user', 'gmail_app_password', 'google_refresh_token')`
    );
    const map = {};
    res.rows.forEach((r) => {
      map[r.key] = String(r.value || '').trim();
    });
    return map;
  } catch (_err) {
    return {};
  }
}

/* Merges PostgreSQL app_settings (editable from Admin UI) over backend/.env defaults */
async function getEffectiveIntegrationConfig() {
  const env = readRawEnvDefaults();
  const dbMap = await getDbSettingsMap();

  const gmailUser = dbMap.gmail_user || env.envGmailUser;
  const notifyEmail = dbMap.notify_email || env.envNotifyEmail || gmailUser;
  const gmailAppPassword = (dbMap.gmail_app_password || env.envGmailPass || '').replace(/\s+/g, '');
  const refreshToken = dbMap.google_refresh_token || env.envRefreshToken || '';
  const googleOAuthConfigured = Boolean(env.googleClientId && env.googleClientSecret);

  return {
    gmailUser,
    notifyEmail,
    gmailAppPassword,
    hasAppPassword: Boolean(gmailAppPassword),
    emailConfigured: Boolean(gmailUser && gmailAppPassword),
    googleClientId: env.googleClientId,
    googleClientSecret: env.googleClientSecret,
    googleRedirectUri: env.googleRedirectUri,
    googleCalendarId: env.googleCalendarId,
    refreshToken,
    googleOAuthConfigured,
    googleCalendarConnected: Boolean(googleOAuthConfigured && refreshToken)
  };
}

async function saveEmailSettings({ notifyEmail, gmailUser, gmailAppPassword }) {
  const cleanNotify = String(notifyEmail || '').trim().toLowerCase();
  const cleanGmail = String(gmailUser || cleanNotify).trim().toLowerCase();
  if (!cleanNotify || !cleanNotify.includes('@')) {
    throw new Error('Ingresa un correo receptor valido.');
  }
  if (!cleanGmail || !cleanGmail.includes('@')) {
    throw new Error('Ingresa un correo remitente Gmail valido.');
  }

  const upsertSetting = async (k, v) => {
    await pool.query(
      `INSERT INTO app_settings (key, value, updated_at)
       VALUES ($1, $2, NOW())
       ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()`,
      [k, v]
    );
  };

  await upsertSetting('notify_email', cleanNotify);
  await upsertSetting('gmail_user', cleanGmail);

  if (typeof gmailAppPassword === 'string' && gmailAppPassword.trim() !== '') {
    const cleanPass = gmailAppPassword.replace(/\s+/g, '');
    await upsertSetting('gmail_app_password', cleanPass);
  }

  // Keep admin account contact email aligned in users table
  await pool.query(`UPDATE users SET email = $1 WHERE id = 'u-admin'`, [cleanNotify]).catch(() => {});

  return getEffectiveIntegrationConfig();
}

async function saveStoredRefreshToken(token) {
  await pool.query(
    `INSERT INTO app_settings (key, value, updated_at)
     VALUES ('google_refresh_token', $1, NOW())
     ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()`,
    [String(token || '').trim()]
  );
}

async function clearStoredRefreshToken() {
  await pool.query(`DELETE FROM app_settings WHERE key = 'google_refresh_token'`);
}

function computeAppointmentTimes(dateIso, timeHHMM, serviceId) {
  const durationMin = SERVICE_DURATION_MINUTES[serviceId] || 30;
  const [y, m, d] = String(dateIso).split('-').map(Number);
  const [hh, mm] = String(timeHHMM).split(':').map(Number);

  const totalStartMin = hh * 60 + mm;
  const totalEndMin = totalStartMin + durationMin;
  const endH = Math.floor(totalEndMin / 60) % 24;
  const endM = totalEndMin % 60;

  const pad = (n) => String(n).padStart(2, '0');
  const datePart = `${y}-${pad(m)}-${pad(d)}`;
  const compactDate = `${y}${pad(m)}${pad(d)}`;

  return {
    durationMin,
    startLocalIso: `${datePart}T${pad(hh)}:${pad(mm)}:00`,
    endLocalIso: `${datePart}T${pad(endH)}:${pad(endM)}:00`,
    startCompact: `${compactDate}T${pad(hh)}${pad(mm)}00`,
    endCompact: `${compactDate}T${pad(endH)}${pad(endM)}00`,
    endTimeHHMM: `${pad(endH)}:${pad(endM)}`
  };
}

function buildGoogleCalendarTemplateUrl(apt, branch) {
  const times = computeAppointmentTimes(apt.date, apt.time, apt.serviceId);
  const title = `Cita Opticas EAM | ${apt.serviceName} (${apt.patientName})`;
  const location = branch ? `${branch.name}, ${branch.address}` : 'Opticas EAM';
  const details = [
    `Codigo de reserva: #${apt.id}`,
    `Paciente: ${apt.patientName}${apt.patientRut ? ' (' + apt.patientRut + ')' : ''}`,
    `Telefono: ${apt.patientPhone || 'No informado'}`,
    `Correo: ${apt.patientEmail}`,
    `Atencion: ${apt.serviceName}`,
    `Profesional: ${apt.professionalName || 'Equipo Clinico Sucursal'}`,
    `Sucursal: ${branch ? branch.name : apt.branchId}`,
    apt.notes ? `Notas: ${apt.notes}` : ''
  ].filter(Boolean).join('\n');

  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: title,
    dates: `${times.startCompact}/${times.endCompact}`,
    ctz: TIMEZONE,
    location,
    details
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

function escapeIcsText(str) {
  return String(str || '')
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

function buildIcsCalendarInvite(apt, branch, cfg, method = 'REQUEST') {
  const times = computeAppointmentTimes(apt.date, apt.time, apt.serviceId);
  const nowUtc = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
  const uid = `opticas-eam-${apt.id}@opticaseam.cl`;
  const location = branch ? `${branch.name}, ${branch.address}` : 'Opticas EAM';
  const summary = `Cita Opticas EAM: ${apt.patientName} (${apt.serviceName})`;
  const description = [
    `Reserva #${apt.id}`,
    `Paciente: ${apt.patientName}${apt.patientRut ? ' | RUT: ' + apt.patientRut : ''}`,
    `Telefono: ${apt.patientPhone || '-'}`,
    `Correo: ${apt.patientEmail}`,
    `Atencion: ${apt.serviceName}`,
    `Profesional: ${apt.professionalName || 'Equipo Clinico Sucursal'}`,
    `Sucursal: ${location}`,
    apt.notes ? `Notas: ${apt.notes}` : ''
  ].filter(Boolean).join('\n');

  const isCancel = method === 'CANCEL';

  const lines = [
    'BEGIN:VCALENDAR',
    'PRODID:-//Opticas EAM//Sistema de Reservas//ES',
    'VERSION:2.0',
    'CALSCALE:GREGORIAN',
    `METHOD:${method}`,
    'BEGIN:VTIMEZONE',
    `TZID:${TIMEZONE}`,
    'BEGIN:STANDARD',
    'TZOFFSETFROM:-0300',
    'TZOFFSETTO:-0400',
    'TZNAME:-04',
    'DTSTART:19700405T000000',
    'END:STANDARD',
    'BEGIN:DAYLIGHT',
    'TZOFFSETFROM:-0400',
    'TZOFFSETTO:-0300',
    'TZNAME:-03',
    'DTSTART:19700906T000000',
    'END:DAYLIGHT',
    'END:VTIMEZONE',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${nowUtc}`,
    `DTSTART;TZID=${TIMEZONE}:${times.startCompact}`,
    `DTEND;TZID=${TIMEZONE}:${times.endCompact}`,
    `SUMMARY:${escapeIcsText(isCancel ? '[CANCELADA] ' + summary : summary)}`,
    `DESCRIPTION:${escapeIcsText(description)}`,
    `LOCATION:${escapeIcsText(location)}`,
    `ORGANIZER;CN="Opticas EAM":mailto:${cfg.gmailUser}`,
    `ATTENDEE;CUTYPE=INDIVIDUAL;ROLE=REQ-PARTICIPANT;PARTSTAT=ACCEPTED;CN="Opticas EAM":mailto:${cfg.notifyEmail}`,
    apt.patientEmail ? `ATTENDEE;CUTYPE=INDIVIDUAL;ROLE=REQ-PARTICIPANT;PARTSTAT=ACCEPTED;CN="${escapeIcsText(apt.patientName)}":mailto:${apt.patientEmail}` : null,
    `SEQUENCE:${isCancel ? 1 : 0}`,
    `STATUS:${isCancel ? 'CANCELLED' : 'CONFIRMED'}`,
    'TRANSP:OPAQUE',
    'END:VEVENT',
    'END:VCALENDAR'
  ].filter(Boolean);

  return lines.join('\r\n');
}

/* ---------------- Direct Google Calendar REST API v3 ---------------- */
async function getGoogleAccessToken(cfg) {
  if (!cfg.googleOAuthConfigured || !cfg.refreshToken) return null;

  const body = new URLSearchParams({
    client_id: cfg.googleClientId,
    client_secret: cfg.googleClientSecret,
    refresh_token: cfg.refreshToken,
    grant_type: 'refresh_token'
  });

  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString()
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Error renovando token Google Calendar: ${errText}`);
  }
  const data = await res.json();
  return data.access_token || null;
}

async function createDirectGoogleCalendarEvent(apt, branch, cfg) {
  const accessToken = await getGoogleAccessToken(cfg);
  if (!accessToken) return null;

  const times = computeAppointmentTimes(apt.date, apt.time, apt.serviceId);
  const location = branch ? `${branch.name}, ${branch.address}` : 'Opticas EAM';
  const description = [
    `Reserva Opticas EAM #${apt.id}`,
    `Paciente: ${apt.patientName}`,
    apt.patientRut ? `RUT: ${apt.patientRut}` : '',
    `Telefono: ${apt.patientPhone || 'No informado'}`,
    `Correo: ${apt.patientEmail}`,
    `Atencion: ${apt.serviceName}`,
    `Profesional: ${apt.professionalName || 'Equipo Clinico Sucursal'}`,
    `Sucursal: ${branch ? branch.name : apt.branchId}`,
    apt.notes ? `Notas: ${apt.notes}` : ''
  ].filter(Boolean).join('\n');

  const eventPayload = {
    summary: `Cita Opticas EAM | ${apt.patientName} (${apt.serviceName})`,
    location,
    description,
    start: { dateTime: times.startLocalIso, timeZone: TIMEZONE },
    end: { dateTime: times.endLocalIso, timeZone: TIMEZONE },
    reminders: {
      useDefault: false,
      overrides: [
        { method: 'popup', minutes: 30 },
        { method: 'email', minutes: 60 }
      ]
    }
  };

  const url = `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(cfg.googleCalendarId)}/events`;
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(eventPayload)
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Google Calendar API insert fallo: ${errText}`);
  }
  const created = await res.json();
  return created.id || null;
}

async function deleteDirectGoogleCalendarEvent(googleEventId, cfg) {
  if (!googleEventId) return false;
  const accessToken = await getGoogleAccessToken(cfg);
  if (!accessToken) return false;

  const url = `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(cfg.googleCalendarId)}/events/${encodeURIComponent(googleEventId)}`;
  const res = await fetch(url, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${accessToken}` }
  });
  return res.ok || res.status === 404 || res.status === 410;
}

/* ---------------- Nodemailer Dual Emails (Admin + Patient) ---------------- */
function createTransporter(cfg) {
  return nodemailer.createTransport({
    host: 'smtp.gmail.com',
    port: 465,
    secure: true,
    auth: {
      user: cfg.gmailUser,
      pass: cfg.gmailAppPassword
    }
  });
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

async function sendBookingEmails(apt, branch, calendarUrl, directCalendarSynced, cfg) {
  if (!cfg.emailConfigured) {
    return { sent: false, reason: 'GMAIL_APP_PASSWORD no configurada' };
  }

  const times = computeAppointmentTimes(apt.date, apt.time, apt.serviceId);
  const transporter = createTransporter(cfg);
  const icsContent = buildIcsCalendarInvite(apt, branch, cfg, 'REQUEST');
  const branchName = branch ? branch.name : apt.branchId;
  const branchAddr = branch ? branch.address : '';
  const mapsUrl = (branch && (branch.maps_url || branch.mapsUrl)) || `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(branchAddr || branchName)}`;

  // 1) EMAIL TO ADMIN / OPTIC (notifyEmail)
  const adminHtml = `
    <div style="font-family:'Segoe UI',Arial,sans-serif;max-width:600px;margin:0 auto;background:#FAF8F4;border:1px solid #E5DED4;border-radius:12px;overflow:hidden;color:#171614;">
      <div style="background:#161513;color:#FAF8F4;padding:22px 28px;">
        <div style="font-size:11px;letter-spacing:2px;text-transform:uppercase;color:#DFC397;">Opticas EAM · Panel de Reservas</div>
        <h1 style="margin:6px 0 0;font-size:21px;font-weight:600;">Nueva Cita Agendada #${escapeHtml(apt.id)}</h1>
      </div>
      <div style="padding:24px 28px;">
        <p style="margin:0 0 16px;font-size:14px;color:#5B564F;">
          Un paciente acaba de agendar una hora en <strong>${escapeHtml(branchName)}</strong>.
          ${directCalendarSynced ? 'El evento ya fue insertado en tu Google Calendar.' : 'Incluye invitacion automatica (.ics) para tu Google Calendar.'}
        </p>
        <table style="width:100%;border-collapse:collapse;background:#FFFFFF;border:1px solid #E5DED4;border-radius:8px;">
          <tr><td style="padding:10px 14px;border-bottom:1px solid #E5DED4;color:#867F76;font-size:12px;width:36%;">PACIENTE</td><td style="padding:10px 14px;border-bottom:1px solid #E5DED4;font-weight:600;">${escapeHtml(apt.patientName)}</td></tr>
          <tr><td style="padding:10px 14px;border-bottom:1px solid #E5DED4;color:#867F76;font-size:12px;">RUT</td><td style="padding:10px 14px;border-bottom:1px solid #E5DED4;font-family:monospace;">${escapeHtml(apt.patientRut || 'No informado')}</td></tr>
          <tr><td style="padding:10px 14px;border-bottom:1px solid #E5DED4;color:#867F76;font-size:12px;">TELEFONO</td><td style="padding:10px 14px;border-bottom:1px solid #E5DED4;">${escapeHtml(apt.patientPhone || 'No informado')}</td></tr>
          <tr><td style="padding:10px 14px;border-bottom:1px solid #E5DED4;color:#867F76;font-size:12px;">CORREO PACIENTE</td><td style="padding:10px 14px;border-bottom:1px solid #E5DED4;">${escapeHtml(apt.patientEmail)}</td></tr>
          <tr><td style="padding:10px 14px;border-bottom:1px solid #E5DED4;color:#867F76;font-size:12px;">SUCURSAL</td><td style="padding:10px 14px;border-bottom:1px solid #E5DED4;"><strong>${escapeHtml(branchName)}</strong><br/><span style="font-size:12px;color:#5B564F;">${escapeHtml(branchAddr)}</span></td></tr>
          <tr><td style="padding:10px 14px;border-bottom:1px solid #E5DED4;color:#867F76;font-size:12px;">CONSULTA</td><td style="padding:10px 14px;border-bottom:1px solid #E5DED4;">${escapeHtml(apt.serviceName)}</td></tr>
          <tr><td style="padding:10px 14px;border-bottom:1px solid #E5DED4;color:#867F76;font-size:12px;">PROFESIONAL</td><td style="padding:10px 14px;border-bottom:1px solid #E5DED4;">${escapeHtml(apt.professionalName || 'Equipo Clinico Sucursal')}</td></tr>
          <tr><td style="padding:10px 14px;border-bottom:1px solid #E5DED4;color:#867F76;font-size:12px;">FECHA Y HORARIO</td><td style="padding:10px 14px;border-bottom:1px solid #E5DED4;font-weight:600;color:#8B5E3C;">${escapeHtml(apt.date)} · ${escapeHtml(apt.time)} a ${escapeHtml(times.endTimeHHMM)} hrs</td></tr>
          ${apt.notes ? `<tr><td style="padding:10px 14px;color:#867F76;font-size:12px;">NOTAS</td><td style="padding:10px 14px;">${escapeHtml(apt.notes)}</td></tr>` : ''}
        </table>
        <div style="margin-top:20px;text-align:center;">
          <a href="${calendarUrl}" target="_blank" rel="noopener noreferrer" style="display:inline-block;background:#171614;color:#FAF8F4;text-decoration:none;padding:11px 22px;border-radius:999px;font-size:13px;font-weight:600;">
            Abrir en Google Calendar
          </a>
        </div>
      </div>
    </div>
  `;

  await transporter.sendMail({
    from: `"Opticas EAM Reservas" <${cfg.gmailUser}>`,
    to: cfg.notifyEmail,
    replyTo: apt.patientEmail || cfg.notifyEmail,
    subject: `[Agenda Opticas EAM] Nueva cita de ${apt.patientName} (${apt.date} ${apt.time})`,
    html: adminHtml,
    icalEvent: {
      filename: `cita-opticas-eam-${apt.id}.ics`,
      method: 'REQUEST',
      content: icsContent
    }
  });

  // 2) PERSONALIZED CONFIRMATION EMAIL TO THE PATIENT (patientEmail)
  if (apt.patientEmail && apt.patientEmail.includes('@')) {
    const patientHtml = `
      <div style="font-family:'Segoe UI',Arial,sans-serif;max-width:600px;margin:0 auto;background:#FAF8F4;border:1px solid #E5DED4;border-radius:12px;overflow:hidden;color:#171614;">
        <div style="background:#384B40;color:#FAF8F4;padding:24px 28px;">
          <div style="font-size:11px;letter-spacing:2px;text-transform:uppercase;color:#D6E5DC;">Opticas EAM · Comprobante de Cita</div>
          <h1 style="margin:6px 0 0;font-size:22px;font-weight:600;">¡Tu consulta esta confirmada!</h1>
        </div>
        <div style="padding:26px 28px;">
          <p style="margin:0 0 16px;font-size:15px;color:#171614;line-height:1.6;">
            Hola <strong>${escapeHtml(apt.patientName)}</strong>, hemos reservado tu hora en <strong>Opticas EAM</strong>. A continuacion te dejamos todos los datos de tu consulta:
          </p>
          <table style="width:100%;border-collapse:collapse;background:#FFFFFF;border:1px solid #E5DED4;border-radius:8px;">
            <tr><td style="padding:10px 14px;border-bottom:1px solid #E5DED4;color:#867F76;font-size:12px;width:36%;">CODIGO DE CITA</td><td style="padding:10px 14px;border-bottom:1px solid #E5DED4;font-family:monospace;font-weight:600;">#${escapeHtml(apt.id)}</td></tr>
            <tr><td style="padding:10px 14px;border-bottom:1px solid #E5DED4;color:#867F76;font-size:12px;">TIPO DE CONSULTA</td><td style="padding:10px 14px;border-bottom:1px solid #E5DED4;font-weight:600;">${escapeHtml(apt.serviceName)}</td></tr>
            <tr><td style="padding:10px 14px;border-bottom:1px solid #E5DED4;color:#867F76;font-size:12px;">PROFESIONAL</td><td style="padding:10px 14px;border-bottom:1px solid #E5DED4;">${escapeHtml(apt.professionalName || 'Equipo Clinico Sucursal')}</td></tr>
            <tr><td style="padding:10px 14px;border-bottom:1px solid #E5DED4;color:#867F76;font-size:12px;">FECHA Y HORA</td><td style="padding:10px 14px;border-bottom:1px solid #E5DED4;font-weight:600;color:#384B40;">${escapeHtml(apt.date)} · ${escapeHtml(apt.time)} hrs</td></tr>
            <tr><td style="padding:10px 14px;border-bottom:1px solid #E5DED4;color:#867F76;font-size:12px;">SUCURSAL</td><td style="padding:10px 14px;border-bottom:1px solid #E5DED4;"><strong>${escapeHtml(branchName)}</strong><br/><span style="font-size:12px;color:#5B564F;">${escapeHtml(branchAddr)}</span></td></tr>
            <tr><td style="padding:10px 14px;color:#867F76;font-size:12px;">PACIENTE</td><td style="padding:10px 14px;">${escapeHtml(apt.patientName)}${apt.patientRut ? ' (' + escapeHtml(apt.patientRut) + ')' : ''}</td></tr>
          </table>

          <div style="margin-top:22px;text-align:center;">
            <a href="${calendarUrl}" target="_blank" rel="noopener noreferrer" style="display:inline-block;background:#384B40;color:#FFFFFF;text-decoration:none;padding:11px 20px;border-radius:999px;font-size:13px;font-weight:600;margin:4px;">
              Añadir a mi Google Calendar
            </a>
            <a href="${mapsUrl}" target="_blank" rel="noopener noreferrer" style="display:inline-block;background:#FFFFFF;color:#171614;border:1px solid #CFC5B7;text-decoration:none;padding:11px 20px;border-radius:999px;font-size:13px;font-weight:600;margin:4px;">
              Como llegar a la sucursal
            </a>
          </div>

          <p style="margin:20px 0 0;font-size:12px;color:#867F76;text-align:center;">
            Te recomendamos llegar 5 minutos antes de tu hora. Si necesitas reprogramar o cancelar, puedes hacerlo desde la seccion Mis Citas en nuestra web.
          </p>
        </div>
      </div>
    `;

    await transporter.sendMail({
      from: `"Opticas EAM" <${cfg.gmailUser}>`,
      to: apt.patientEmail,
      replyTo: cfg.notifyEmail,
      subject: `Confirmacion de tu cita en Opticas EAM (${apt.date} a las ${apt.time} hrs)`,
      html: patientHtml,
      icalEvent: {
        filename: `mi-cita-opticas-eam-${apt.id}.ics`,
        method: 'REQUEST',
        content: icsContent
      }
    });
  }

  return { sent: true };
}

async function sendCancellationEmails(apt, branch, cfg) {
  if (!cfg.emailConfigured) return { sent: false };

  const transporter = createTransporter(cfg);
  const icsCancel = buildIcsCalendarInvite(apt, branch, cfg, 'CANCEL');
  const branchName = branch ? branch.name : apt.branchId;

  await transporter.sendMail({
    from: `"Opticas EAM Reservas" <${cfg.gmailUser}>`,
    to: cfg.notifyEmail,
    subject: `[Cancelada] Cita #${apt.id} de ${apt.patientName} (${apt.date} ${apt.time})`,
    html: `<p>La cita <strong>#${escapeHtml(apt.id)}</strong> de <strong>${escapeHtml(apt.patientName)}</strong> en <strong>${escapeHtml(branchName)}</strong> (${escapeHtml(apt.date)} a las ${escapeHtml(apt.time)} hrs) fue cancelada y el horario quedo disponible nuevamente.</p>`,
    icalEvent: {
      filename: `cancelacion-opticas-eam-${apt.id}.ics`,
      method: 'CANCEL',
      content: icsCancel
    }
  });

  if (apt.patientEmail && apt.patientEmail.includes('@')) {
    await transporter.sendMail({
      from: `"Opticas EAM" <${cfg.gmailUser}>`,
      to: apt.patientEmail,
      subject: `Tu cita en Opticas EAM fue cancelada (${apt.date} ${apt.time})`,
      html: `<p>Hola <strong>${escapeHtml(apt.patientName)}</strong>, te confirmamos que tu cita <strong>#${escapeHtml(apt.id)}</strong> en <strong>${escapeHtml(branchName)}</strong> (${escapeHtml(apt.date)} a las ${escapeHtml(apt.time)} hrs) ha sido cancelada. Cuando quieras puedes reagendar en nuestra pagina web.</p>`,
      icalEvent: {
        filename: `cancelacion-cita-${apt.id}.ics`,
        method: 'CANCEL',
        content: icsCancel
      }
    });
  }

  return { sent: true };
}

async function handleAppointmentCreated(apt) {
  const cfg = await getEffectiveIntegrationConfig();
  let branch = null;
  try {
    const bRes = await pool.query('SELECT * FROM branches WHERE id = $1 LIMIT 1', [apt.branchId]);
    if (bRes.rowCount > 0) branch = bRes.rows[0];
  } catch (_e) { /* ignore */ }

  const calendarUrl = buildGoogleCalendarTemplateUrl(apt, branch);
  let googleEventId = null;
  let emailSent = false;

  try {
    googleEventId = await createDirectGoogleCalendarEvent(apt, branch, cfg);
    if (googleEventId) {
      await pool.query('UPDATE appointments SET google_event_id = $1 WHERE id = $2', [googleEventId, apt.id]);
      console.log(`[Google Calendar] Evento creado: ${googleEventId}`);
    }
  } catch (calErr) {
    console.error('[Google Calendar Error]', calErr.message);
  }

  try {
    const mailRes = await sendBookingEmails(apt, branch, calendarUrl, Boolean(googleEventId), cfg);
    emailSent = Boolean(mailRes.sent);
    if (emailSent) {
      await pool.query('UPDATE appointments SET email_notified = TRUE WHERE id = $1', [apt.id]);
      console.log(`[Gmail SMTP] Correos enviados (Admin: ${cfg.notifyEmail} + Paciente: ${apt.patientEmail}) para cita #${apt.id}`);
    }
  } catch (mailErr) {
    console.error('[Gmail SMTP Error]', mailErr.message);
  }

  return { calendarUrl, googleEventId, emailSent };
}

async function handleAppointmentCancelled(aptRow) {
  const cfg = await getEffectiveIntegrationConfig();
  let branch = null;
  try {
    const bRes = await pool.query('SELECT * FROM branches WHERE id = $1 LIMIT 1', [aptRow.branch_id]);
    if (bRes.rowCount > 0) branch = bRes.rows[0];
  } catch (_e) { /* ignore */ }

  if (aptRow.google_event_id) {
    try {
      await deleteDirectGoogleCalendarEvent(aptRow.google_event_id, cfg);
      await pool.query(`UPDATE appointments SET google_event_id = '' WHERE id = $1`, [aptRow.id]);
    } catch (calErr) {
      console.error('[Google Calendar Delete Error]', calErr.message);
    }
  }

  try {
    const apt = {
      id: aptRow.id,
      branchId: aptRow.branch_id,
      serviceId: aptRow.service_id,
      serviceName: aptRow.service_name,
      professionalName: aptRow.professional_name,
      date: aptRow.appointment_date instanceof Date ? aptRow.appointment_date.toISOString().slice(0, 10) : String(aptRow.appointment_date).slice(0, 10),
      time: aptRow.appointment_time,
      patientName: aptRow.patient_name,
      patientRut: aptRow.patient_rut,
      patientEmail: aptRow.patient_email,
      patientPhone: aptRow.patient_phone,
      notes: aptRow.notes
    };
    await sendCancellationEmails(apt, branch, cfg);
  } catch (mailErr) {
    console.error('[Gmail Cancel Error]', mailErr.message);
  }
}

async function sendTestNotification() {
  const cfg = await getEffectiveIntegrationConfig();
  if (!cfg.emailConfigured) {
    throw new Error('Falta la Contrasena de Aplicacion de Gmail (16 letras). Guardala en el Panel Admin o en backend/.env.');
  }
  const transporter = createTransporter(cfg);
  await transporter.verify();

  const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
  const sampleApt = {
    id: 'PRUEBA',
    branchId: 'balmaceda',
    serviceId: 'evaluacion-visual',
    serviceName: 'Evaluacion Visual / Receta (Prueba de Conexion)',
    professionalName: 'Equipo Clinico Opticas EAM',
    date: tomorrow,
    time: '10:15',
    patientName: 'Paciente de Prueba Opticas EAM',
    patientRut: '76.974.865-2',
    patientEmail: cfg.notifyEmail,
    patientPhone: '+56 9 8421 0090',
    notes: 'Prueba de envio para la optica y comprobante del paciente.'
  };
  const sampleBranch = {
    name: 'Sucursal Puente Alto Balmaceda',
    address: 'Balmaceda 28, 8180919 Puente Alto, Region Metropolitana'
  };

  let googleEventId = null;
  if (cfg.googleCalendarConnected) {
    googleEventId = await createDirectGoogleCalendarEvent(sampleApt, sampleBranch, cfg);
  }

  const calUrl = buildGoogleCalendarTemplateUrl(sampleApt, sampleBranch);
  await sendBookingEmails(sampleApt, sampleBranch, calUrl, Boolean(googleEventId), cfg);

  return {
    notifyEmail: cfg.notifyEmail,
    directCalendarCreated: Boolean(googleEventId)
  };
}

module.exports = {
  getEffectiveIntegrationConfig,
  saveEmailSettings,
  saveStoredRefreshToken,
  clearStoredRefreshToken,
  buildGoogleCalendarTemplateUrl,
  handleAppointmentCreated,
  handleAppointmentCancelled,
  sendTestNotification
};
