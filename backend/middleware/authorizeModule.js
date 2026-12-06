'use strict';

const { authenticate } = require('./authenticate');
const authorizePermission = require('./authorizePermission');

const actionFor = (method, routePath) => {
  if (method === 'GET' || method === 'HEAD') return '';
  if (method === 'DELETE') return '.delete';
  if (method === 'POST' && ['/', ''].includes(routePath)) return '.create';
  return '.edit';
};

// Public reads are reserved for catalog data. Every mutation and all operational
// modules require an active employee role and the matching assigned permission.
function authorizeModule(module, { publicRead = false } = {}) {
  return (req, res, next) => {
    if (req.adminModuleAuthorized) return next();
    if (publicRead && ['GET', 'HEAD'].includes(req.method)) return next();
    authenticate(req, res, error => {
      if (error) return next(error);
      const action = actionFor(req.method, req.path);
      const permission = module === 'dashboard' ? 'dashboard.view' : `pages.${module}${action}`;
      return authorizePermission(permission)(req, res, () => {
        req.adminModuleAuthorized = true;
        return next();
      });
    });
  };
}

module.exports = authorizeModule;
