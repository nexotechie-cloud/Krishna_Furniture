'use strict';

const { createHash } = require('node:crypto');
const { Op } = require('sequelize');
const db = require('../models');
const { isAdminTestModeEnabled } = require('../security/authConfig');

const COOKIE_NAME = 'kf_session';

function getCookie(req, name) {
  const raw = req.headers.cookie || '';
  for (const part of raw.split(';')) {
    const separator = part.indexOf('=');
    if (separator < 0 || part.slice(0, separator).trim() !== name) continue;
    return part.slice(separator + 1).trim();
  }
  return '';
}

function hashSessionToken(token) {
  return createHash('sha256').update(token).digest('hex');
}

function sessionCookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    path: '/',
    maxAge: 8 * 60 * 60 * 1000
  };
}

/* ORIGINAL IMPLEMENTATION (Git HEAD), retained as commented source:
async function authenticate(req, res, next) {
  const token = getCookie(req, COOKIE_NAME);
  if (!token || token.length > 100) {
    return res.status(401).json({ success: false, message: 'Authentication required' });
  }

  try {
    const session = await db.UserSession.findOne({
      where: {
        refresh_token_hash: hashSessionToken(token),
        revoked_at: null,
        expires_at: { [Op.gt]: new Date() }
      },
      attributes: ['id', 'user_id', 'auth_mode']
    });
    if (!session) return res.status(401).json({ success: false, message: 'Session is invalid or expired' });

    const user = await db.User.findOne({
      where: { id: session.user_id, is_active: true, deleted_at: null },
      attributes: ['id', 'username', 'email', 'phone', 'first_name', 'last_name']
    });
    if (!user) return res.status(401).json({ success: false, message: 'Session is invalid or expired' });

    req.user = user;
    req.authSession = session;
    req.authMode = token.startsWith('test_') ? 'test' : session.auth_mode === 'customer' ? 'customer' : 'standard';
    return next();
  } catch (error) {
    console.error('Session authentication failed:', error);
    return res.status(500).json({ success: false, message: 'Unable to validate session' });
  }
}
*/
// NEW IMPLEMENTATION: active function below accepts the admin test bearer token
// while retaining the original cookie-session validation path.
async function authenticate(req, res, next) {
  const authorization = req.get('authorization') || '';
  const bearerToken = /^Bearer\s+(.+)$/i.exec(authorization)?.[1] || '';
  const adminTestToken = bearerToken.startsWith('admin_test_') && isAdminTestModeEnabled();
  const token = adminTestToken ? bearerToken : getCookie(req, COOKIE_NAME);
  if (!token || token.length > 100) {
    return res.status(401).json({ success: false, message: 'Authentication required' });
  }
  try {
    const session = await db.UserSession.findOne({
      where: {
        refresh_token_hash: hashSessionToken(token),
        revoked_at: null,
        expires_at: { [Op.gt]: new Date() }
      },
      attributes: ['id', 'user_id', 'auth_mode']
    });
    if (!session) return res.status(401).json({ success: false, message: 'Session is invalid or expired' });

    const user = await db.User.findOne({
      where: { id: session.user_id, is_active: true, deleted_at: null },
      attributes: ['id', 'username', 'email', 'phone', 'first_name', 'last_name']
    });
    if (!user) return res.status(401).json({ success: false, message: 'Session is invalid or expired' });

    req.user = user;
    req.authSession = session;
    req.authMode = adminTestToken ? 'admin-test' : token.startsWith('test_') ? 'test' : session.auth_mode === 'customer' ? 'customer' : 'standard';
    return next();
  } catch (error) {
    console.error('Session authentication failed:', error);
    return res.status(500).json({ success: false, message: 'Unable to validate session' });
  }
}

module.exports = { authenticate, COOKIE_NAME, getCookie, hashSessionToken, sessionCookieOptions };
