'use strict';

const { Op } = require('sequelize');
const db = require('../models');

async function getEffectivePermissionNames(userId) {
  const assignments = await db.UserRole.findAll({
    where: { user_id: userId },
    attributes: ['role_id'],
    include: [{ model: db.Role, as: 'RoleId', where: { is_active: true }, attributes: [], required: true }]
  });
  const roleIds = [...new Set(assignments.map(row => String(row.role_id)))];
  if (roleIds.length === 0) return [];

  const mappings = await db.RolePermission.findAll({
    where: { role_id: { [Op.in]: roleIds } },
    attributes: ['permission_id']
  });
  const permissionIds = [...new Set(mappings.map(row => String(row.permission_id)))];
  if (permissionIds.length === 0) return [];

  const permissions = await db.Permission.findAll({
    where: { id: { [Op.in]: permissionIds } },
    attributes: ['name'],
    order: [['name', 'ASC']]
  });
  return [...new Set(permissions.map(permission => permission.name))];
}

function restrictTestModePermissions(permissions) {
  return permissions.filter(name => !name.startsWith('pages.') && !name.startsWith('dashboard.'));
}

module.exports = { getEffectivePermissionNames, restrictTestModePermissions };
