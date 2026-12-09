'use strict';

function isTestModeEnabled() {
  return (process.env.NODE_ENV || 'development') === 'development'
    && String(process.env.AUTH_TEST_MODE || '').toLowerCase() === 'true';
}

function isAdminTestModeEnabled() {
  const nodeEnv = String(process.env.NODE_ENV || '').toLowerCase();
  return ['development', 'test'].includes(nodeEnv)
    && String(process.env.ADMIN_TEST_MODE || '').toLowerCase() === 'true';
}

function getAllowedOrigins() {
  const configured = process.env.CORS_ORIGINS || process.env.FRONTEND_ORIGIN || 'http://localhost:5173';
  return new Set(configured.split(',').map(origin => origin.trim()).filter(Boolean));
}

// ORIGINAL IMPLEMENTATION (Git HEAD):
// module.exports = { isTestModeEnabled, getAllowedOrigins };
// NEW IMPLEMENTATION: preserve the original exports and add the admin test-mode check.
module.exports = { isTestModeEnabled, isAdminTestModeEnabled, getAllowedOrigins };
