'use strict';

const express = require('express');
const { requireAdmin } = require('../middleware/auth');
const {
  getEffectiveIntegrationConfig,
  saveEmailSettings,
  saveStoredRefreshToken,
  clearStoredRefreshToken,
  sendTestNotification
} = require('../services/notifications');
const {
  getSavedNewsQuery,
  syncGoogleOpticalNews
} = require('../services/googleNews');

const router = express.Router();

router.get('/integrations/status', requireAdmin, async (_req, res) => {
  try {
    const [cfg, newsQuery] = await Promise.all([
      getEffectiveIntegrationConfig(),
      getSavedNewsQuery()
    ]);
    return res.json({
      ok: true,
      emailConfigured: cfg.emailConfigured,
      hasAppPassword: cfg.hasAppPassword,
      gmailUser: cfg.gmailUser,
      notifyEmail: cfg.notifyEmail,
      googleOAuthConfigured: cfg.googleOAuthConfigured,
      googleCalendarConnected: cfg.googleCalendarConnected,
      googleRedirectUri: cfg.googleRedirectUri,
      newsQuery
    });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
});

router.put('/integrations/email-config', requireAdmin, async (req, res) => {
  try {
    const updated = await saveEmailSettings({
      notifyEmail: req.body.notifyEmail,
      gmailUser: req.body.gmailUser,
      gmailAppPassword: req.body.gmailAppPassword
    });
    return res.json({
      ok: true,
      emailConfigured: updated.emailConfigured,
      hasAppPassword: updated.hasAppPassword,
      gmailUser: updated.gmailUser,
      notifyEmail: updated.notifyEmail
    });
  } catch (err) {
    return res.status(400).json({ ok: false, error: err.message });
  }
});

router.post('/integrations/test-email', requireAdmin, async (_req, res) => {
  try {
    const result = await sendTestNotification();
    return res.json({ ok: true, ...result });
  } catch (err) {
    console.error('[POST /api/integrations/test-email]', err.message);
    return res.status(400).json({ ok: false, error: err.message });
  }
});

router.post('/blog/sync-google-news', requireAdmin, async (req, res) => {
  try {
    const customQuery = req.body && req.body.query ? String(req.body.query).trim() : null;
    const result = await syncGoogleOpticalNews(customQuery);
    return res.json({ ok: true, ...result });
  } catch (err) {
    console.error('[POST /api/blog/sync-google-news]', err.message);
    return res.status(500).json({ ok: false, error: err.message });
  }
});

/* Google Calendar OAuth2 Authorization Flow */
router.get('/google/auth', async (_req, res) => {
  const cfg = await getEffectiveIntegrationConfig();
  if (!cfg.googleOAuthConfigured) {
    return res.status(400).send(
      'Faltan GOOGLE_CLIENT_ID y GOOGLE_CLIENT_SECRET en backend/.env. Configuralos primero y vuelve a intentar.'
    );
  }
  const params = new URLSearchParams({
    client_id: cfg.googleClientId,
    redirect_uri: cfg.googleRedirectUri,
    response_type: 'code',
    scope: 'https://www.googleapis.com/auth/calendar.events',
    access_type: 'offline',
    prompt: 'consent'
  });
  return res.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`);
});

router.get('/google/callback', async (req, res) => {
  try {
    const code = String(req.query.code || '');
    if (!code) {
      return res.redirect('/#admin');
    }
    const cfg = await getEffectiveIntegrationConfig();
    const body = new URLSearchParams({
      code,
      client_id: cfg.googleClientId,
      client_secret: cfg.googleClientSecret,
      redirect_uri: cfg.googleRedirectUri,
      grant_type: 'authorization_code'
    });

    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body.toString()
    });

    if (!tokenRes.ok) {
      const txt = await tokenRes.text();
      return res.status(400).send(`Error conectando Google Calendar: ${txt}`);
    }

    const tokenData = await tokenRes.json();
    if (tokenData.refresh_token) {
      await saveStoredRefreshToken(tokenData.refresh_token);
    }
    return res.redirect('/#admin');
  } catch (err) {
    return res.status(500).send(`Error en callback de Google Calendar: ${err.message}`);
  }
});

router.post('/google/disconnect', requireAdmin, async (_req, res) => {
  try {
    await clearStoredRefreshToken();
    return res.json({ ok: true });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
});

module.exports = { router };
