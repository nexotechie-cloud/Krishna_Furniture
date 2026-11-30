'use strict';

const { getAllowedOrigins } = require('../security/authConfig');
const { COOKIE_NAME, getCookie } = require('./authenticate');

function validateOrigin(req, res, next) {
  const origin = req.get('origin');
  if (origin && !getAllowedOrigins().has(origin)) {
    return res.status(403).json({ success: false, message: 'Origin is not allowed' });
  }
  return next();
}

function requireCsrfProtection(req, res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  const hasSessionCookie = Boolean(getCookie(req, COOKIE_NAME));
  const origin = req.get('origin');
  const fetchSite = req.get('sec-fetch-site');
  if ((origin && !getAllowedOrigins().has(origin))
    || (hasSessionCookie && (!origin || req.get('x-csrf-protection') !== '1' || fetchSite === 'cross-site'))) {
    return res.status(403).json({ success: false, message: 'CSRF validation failed' });
  }
  return next();
}

module.exports = { validateOrigin, requireCsrfProtection };
