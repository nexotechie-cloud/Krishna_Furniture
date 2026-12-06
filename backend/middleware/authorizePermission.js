'use strict';

const { getEffectivePermissionNames, restrictTestModePermissions } = require('../services/permissionService');
const db = require('../models');

async function hasAdminRole(userId) {
  const assignments = await db.UserRole.findAll({
    where: { user_id: userId }, attributes: [],
    include: [{ model: db.Role, as: 'RoleId', where: { is_active: true }, attributes: ['name'], required: true }]
  });
  return assignments.some(row => row.RoleId && row.RoleId.name.toLowerCase() !== 'customer');
}

function authorizePermission(permissionName) {
  return async (req, res, next) => {
    if (!req.user || req.user.id == null) {
      return res.status(401).json({ success: false, message: 'Authentication required' });
    }
    if (req.authMode === 'customer') return res.status(403).json({ success: false, message: 'Internal account login required' });
    try {
      if (!await hasAdminRole(req.user.id)) return res.status(403).json({ success: false, message: 'Administrator access required' });
      const assignedPermissions = await getEffectivePermissionNames(req.user.id);
      const permissions = req.authMode === 'test'
        ? restrictTestModePermissions(assignedPermissions)
        : assignedPermissions;
      if (!permissions.includes(permissionName)) {
        return res.status(403).json({ success: false, message: 'Permission denied' });
      }
      req.effectivePermissions = permissions;
      return next();
    } catch (error) {
      console.error('Permission check failed:', error);
      return res.status(500).json({ success: false, message: 'Unable to verify permissions' });
    }
  };
}

function authorizeAnyPermission(permissionNames) {
  return async (req, res, next) => {
    if (!req.user || req.user.id == null) {
      return res.status(401).json({ success: false, message: 'Authentication required' });
    }
    if (req.authMode === 'customer') return res.status(403).json({ success: false, message: 'Internal account login required' });
    try {
      if (!await hasAdminRole(req.user.id)) return res.status(403).json({ success: false, message: 'Administrator access required' });
      const assignedPermissions = await getEffectivePermissionNames(req.user.id);
      const permissions = req.authMode === 'test'
        ? restrictTestModePermissions(assignedPermissions)
        : assignedPermissions;
      if (!permissionNames.some(permission => permissions.includes(permission))) {
        return res.status(403).json({ success: false, message: 'Permission denied' });
      }
      req.effectivePermissions = permissions;
      return next();
    } catch (error) {
      console.error('Permission check failed:', error);
      return res.status(500).json({ success: false, message: 'Unable to verify permissions' });
    }
  };
}

module.exports = authorizePermission;
module.exports.authorizeAnyPermission = authorizeAnyPermission;
