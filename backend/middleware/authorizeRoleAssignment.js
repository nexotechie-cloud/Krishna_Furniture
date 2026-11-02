'use strict';

const authorizePermission = require('./authorizePermission');

function authorizeRoleAssignment(req, res, next) {
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  if (body.role_ids === undefined && body.role_name === undefined) return next();
  return authorizePermission('pages.roles.edit')(req, res, next);
}

module.exports = authorizeRoleAssignment;
