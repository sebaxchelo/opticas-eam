'use strict';

const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const express = require('express');
const cors = require('cors');
const { dbState } = require('./db/pool');
const { initializeDatabase } = require('./db/init');
const { attachUserIfPresent } = require('./middleware/auth');
const { startAutoGoogleNewsScheduler } = require('./services/googleNews');

const { router: authRoutes } = require('./routes/auth');
const { router: catalogRoutes } = require('./routes/catalog');
const { router: schedulingRoutes } = require('./routes/scheduling');
const { router: cmsRoutes } = require('./routes/cms');
const { router: integrationsRoutes } = require('./routes/integrations');

const app = express();
const PORT = Number(process.env.PORT) || 5500;
const FRONTEND_ROOT = path.resolve(__dirname, '..');

app.use(cors());
app.use(express.json({ limit: '2mb' }));
app.use(attachUserIfPresent);

// Health endpoint (retries connection by re-reading backend/.env if disconnected)
app.get('/api/health', async (_req, res) => {
  if (!dbState.connected) {
    await initializeDatabase();
  }
  res.json({
    ok: true,
    dbConnected: dbState.connected,
    database: dbState.database,
    error: dbState.lastError
  });
});

// Retry DB initialization automatically if a request arrives while disconnected
app.use('/api', async (_req, res, next) => {
  if (!dbState.connected) {
    const connectedNow = await initializeDatabase();
    if (!connectedNow) {
      return res.status(503).json({
        ok: false,
        dbConnected: false,
        error: `PostgreSQL no conectado (${dbState.lastError || 'verifica credenciales'}). Edita DB_PASSWORD en backend/.env.`
      });
    }
  }
  next();
});

app.use('/api/auth', authRoutes);
app.use('/api/products', catalogRoutes);
app.use('/api', schedulingRoutes);
app.use('/api', integrationsRoutes);
app.use('/api', cmsRoutes);

// Never expose backend folder or dotfiles over static HTTP
app.use('/backend', (_req, res) => res.status(404).send('Not Found'));
app.use(express.static(FRONTEND_ROOT, { dotfiles: 'ignore' }));

app.get('/', (_req, res) => {
  res.sendFile(path.join(FRONTEND_ROOT, 'index.html'));
});

async function start() {
  await initializeDatabase();
  startAutoGoogleNewsScheduler();
  app.listen(PORT, () => {
    console.log(`==========================================================`);
    console.log(`  OPTICAS EAM | Servidor Web + API PostgreSQL`);
    console.log(`  URL: http://localhost:${PORT}/`);
    console.log(`  PostgreSQL: ${dbState.connected ? 'CONECTADO (' + dbState.database + ')' : 'PENDIENTE (revisa DB_PASSWORD en backend/.env)'}`);
    console.log(`==========================================================`);
  });
}

start();
