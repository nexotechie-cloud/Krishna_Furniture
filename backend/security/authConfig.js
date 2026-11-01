'use strict';

function isTestModeEnabled() {
  return (process.env.NODE_ENV || 'development') === 'development'
    && String(process.env.AUTH_TEST_MODE || '').toLowerCase() === 'true';
}

function getAllowedOrigins() {
  const configured = process.env.CORS_ORIGINS || process.env.FRONTEND_ORIGIN || 'http://localhost:5173';
  return new Set(configured.split(',').map(origin => origin.trim()).filter(Boolean));
}

module.exports = { isTestModeEnabled, getAllowedOrigins };
