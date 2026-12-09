'use strict';

const { randomBytes } = require('node:crypto');
const db = require('../models');
const { COOKIE_NAME, hashSessionToken, sessionCookieOptions } = require('../middleware/authenticate');

const SESSION_TTL_MS = 8 * 60 * 60 * 1000;
const ADMIN_TEST_SESSION_TTL_MS = 60 * 60 * 1000;

/* ORIGINAL IMPLEMENTATION (Git HEAD), retained as commented source:
async function createSession(user, req, res, { testMode = false, authMode = 'internal' } = {}) {
  const randomToken = randomBytes(32).toString('base64url');
  const token = testMode ? `test_${randomToken}` : randomToken;
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
  const session = await db.UserSession.create({
    user_id: user.id,
    auth_mode: authMode,
    refresh_token_hash: hashSessionToken(token),
    user_agent: (req.get('user-agent') || '').slice(0, 255) || null,
    ip_address: req.ip || null,
    expires_at: expiresAt
  });
  res.cookie(COOKIE_NAME, token, sessionCookieOptions());
  return session;
}
*/
// NEW IMPLEMENTATION: active function below adds database-backed admin test sessions.
async function createSession(user, req, res, { testMode = false, adminTestMode = false, authMode = 'internal', ttlMs = SESSION_TTL_MS, exposeToken = false } = {}) {
  const randomToken = randomBytes(32).toString('base64url');
  const token = adminTestMode ? `admin_test_${randomToken}` : testMode ? `test_${randomToken}` : randomToken;
  const expiresAt = new Date(Date.now() + ttlMs);
  const session = await db.UserSession.create({
    user_id: user.id,
    auth_mode: authMode,
    refresh_token_hash: hashSessionToken(token),
    user_agent: (req.get('user-agent') || '').slice(0, 255) || null,
    ip_address: req.ip || null,
    expires_at: expiresAt
  });
  if (!exposeToken) res.cookie(COOKIE_NAME, token, sessionCookieOptions());
  return exposeToken ? { session, token } : session;
}

function clearSessionCookie(res) {
  res.clearCookie(COOKIE_NAME, sessionCookieOptions());
}

// ORIGINAL IMPLEMENTATION (Git HEAD): module.exports = { createSession, clearSessionCookie, SESSION_TTL_MS };
// NEW IMPLEMENTATION: export the additional one-hour admin test-session TTL.
module.exports = { createSession, clearSessionCookie, SESSION_TTL_MS, ADMIN_TEST_SESSION_TTL_MS };
