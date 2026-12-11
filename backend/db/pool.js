'use strict';

const path = require('path');
const dotenv = require('dotenv');
const { Pool } = require('pg');

const ENV_PATH = path.join(__dirname, '..', '.env');
dotenv.config({ path: ENV_PATH });

function readDbConfig() {
  dotenv.config({ path: ENV_PATH, override: true });
  return {
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT) || 5432,
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'opticas_eam',
    max: 12,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 5000
  };
}

let dbConfig = readDbConfig();
let activePool = new Pool(dbConfig);

activePool.on('error', (err) => {
  console.error('[PostgreSQL Pool Error]', err.message);
});

function refreshPoolFromEnv() {
  const nextCfg = readDbConfig();
  const changed =
    nextCfg.host !== dbConfig.host ||
    nextCfg.port !== dbConfig.port ||
    nextCfg.user !== dbConfig.user ||
    nextCfg.password !== dbConfig.password ||
    nextCfg.database !== dbConfig.database;

  dbConfig = nextCfg;
  dbState.database = dbConfig.database;

  if (changed) {
    const oldPool = activePool;
    activePool = new Pool(dbConfig);
    activePool.on('error', (err) => {
      console.error('[PostgreSQL Pool Error]', err.message);
    });
    oldPool.end().catch(() => {});
  }
  return dbConfig;
}

// Proxy pool wrapper so all routes always query the latest activePool
const pool = {
  query: (...args) => activePool.query(...args),
  connect: (...args) => activePool.connect(...args)
};

const dbState = {
  connected: false,
  lastError: null,
  database: dbConfig.database
};

function normalizeRut(raw) {
  return String(raw || '').replace(/[^0-9kK]/g, '').toUpperCase();
}

function formatRut(raw) {
  const cleaned = normalizeRut(raw);
  if (cleaned.length <= 1) return cleaned;
  const body = cleaned.slice(0, -1);
  const dv = cleaned.slice(-1);
  const formattedBody = body.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${formattedBody}-${dv}`;
}

module.exports = {
  pool,
  getDbConfig: () => dbConfig,
  refreshPoolFromEnv,
  dbState,
  normalizeRut,
  formatRut
};
