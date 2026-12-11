'use strict';

const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET || 'opticas_eam_clave_secreta_local_2026';

function signToken(user) {
  return jwt.sign(
    {
      id: user.id,
      email: user.email,
      rut: user.rut,
      role: user.role,
      branchId: user.branchId || null
    },
    JWT_SECRET,
    { expiresIn: '7d' }
  );
}

function attachUserIfPresent(req, _res, next) {
  const header = req.headers.authorization || '';
  if (header.startsWith('Bearer ')) {
    const token = header.slice(7);
    try {
      req.user = jwt.verify(token, JWT_SECRET);
    } catch (_err) {
      req.user = null;
    }
  } else {
    req.user = null;
  }
  next();
}

function requireAuth(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ ok: false, error: 'Sesion requerida.' });
  }
  next();
}

function requireStaff(req, res, next) {
  if (!req.user || !['admin', 'branch'].includes(req.user.role)) {
    return res.status(403).json({ ok: false, error: 'Permisos insuficientes.' });
  }
  next();
}

function requireAdmin(req, res, next) {
  if (!req.user || req.user.role !== 'admin') {
    return res.status(403).json({ ok: false, error: 'Se requiere rol de Administrador Total.' });
  }
  next();
}

module.exports = {
  signToken,
  attachUserIfPresent,
  requireAuth,
  requireStaff,
  requireAdmin
};
