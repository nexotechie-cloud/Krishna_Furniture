'use strict';

const { Op } = require('sequelize');
const db = require('../models');
const { Role, Permission, UserRole, RolePermission, FileRoleAccess } = db;

/**
 * Domain error thrown by the role service.
 * The controller maps `statusCode` + `message` to the API response.
 */
class RoleServiceError extends Error {
  constructor(message, statusCode = 400) {
    super(message);
    this.name = 'RoleServiceError';
    this.statusCode = statusCode;
  }
}

/**
 * Transforms a Role model instance into the API-facing shape,
 * mirroring the User Master transform style.
 */
const toDomainRole = (role) => ({
  id: role.id,
  role_id: `ROL-${String(role.id).padStart(3, '0')}`,
  name: role.name,
  display_name: role.display_name,
  description: role.description || '',
  is_system: Boolean(role.is_system),
  is_active: Boolean(role.is_active),
  status: role.is_active ? 'Active' : 'Inactive',
  created_at: role.created_at,
  updated_at: role.updated_at
});

/**
 * GET /api/roles - Retrieve all roles (newest first).
 */
const getAllRoles = async () => {
  const roles = await Role.findAll({
    order: [['created_at', 'DESC']]
  });

  return roles.map(toDomainRole);
};

/**
 * GET /api/roles/:id - Retrieve a single role by ID.
 * Returns null when the role does not exist.
 */
const getRoleById = async (id) => {
  const role = await Role.findByPk(id);
  if (!role) return null;
  return toDomainRole(role);
};

const validatePermissionIds = async (permissionIds) => {
  if (!Array.isArray(permissionIds)) {
    throw new RoleServiceError('permissionIds must be an array');
  }

  const uniqueIds = [...new Set(permissionIds)];
  const permissions = uniqueIds.length
    ? await Permission.findAll({ where: { id: uniqueIds }, attributes: ['id'] })
    : [];
  const existingIds = new Set(permissions.map(permission => String(permission.id)));
  const invalidIds = uniqueIds.filter(id => !existingIds.has(String(id)));
  if (invalidIds.length) {
    throw new RoleServiceError(`Invalid permission IDs: ${invalidIds.join(', ')}`);
  }

  return uniqueIds;
};

const replaceRolePermissions = async (roleId, permissionIds, transaction) => {
  await RolePermission.destroy({ where: { role_id: roleId }, transaction });
  if (permissionIds.length) {
    await RolePermission.bulkCreate(permissionIds.map(permissionId => ({
      role_id: roleId,
      permission_id: permissionId,
      granted_at: new Date()
    })), { transaction });
  }
};

/**
 * POST /api/roles - Create a role.
 * Values are expected to already be trimmed by the controller.
 */
const createRole = async ({ name, display_name, description, is_system, permissionIds }) => {
  const existing = await Role.findOne({ where: { name } });
  if (existing) {
    throw new RoleServiceError('Role name already exists', 409);
  }

  const validatedPermissionIds = permissionIds === undefined
    ? undefined
    : await validatePermissionIds(permissionIds);

  const role = await db.sequelize.transaction(async transaction => {
    const createdRole = await Role.create({
      name,
      display_name,
      description: description || null,
      is_system: is_system === true
    }, { transaction });
    if (validatedPermissionIds !== undefined) {
      await replaceRolePermissions(createdRole.id, validatedPermissionIds, transaction);
    }
    return createdRole;
  });

  return toDomainRole(role);
};

/**
 * PUT /api/roles/:id - Update a role.
 * Only the provided fields are updated.
 * System roles are protected: their `is_system` flag is always kept true.
 */
const updateRole = async (id, { name, display_name, description, is_system, permissionIds }) => {
  const role = await Role.findByPk(id);
  if (!role) {
    throw new RoleServiceError('Role not found', 404);
  }

  if (name !== undefined && name !== role.name) {
    const existing = await Role.findOne({
      where: { name, id: { [Op.ne]: id } }
    });
    if (existing) {
      throw new RoleServiceError('Role name already exists', 409);
    }
  }

  const updateData = {};
  if (name !== undefined) updateData.name = name;
  if (display_name !== undefined) updateData.display_name = display_name;
  if (description !== undefined) updateData.description = description || null;
  if (is_system !== undefined) {
    // Never allow a system role to be unprotected through an update.
    updateData.is_system = role.is_system ? true : is_system === true;
  }

  const validatedPermissionIds = permissionIds === undefined
    ? undefined
    : await validatePermissionIds(permissionIds);

  await db.sequelize.transaction(async transaction => {
    await role.update(updateData, { transaction });
    if (validatedPermissionIds !== undefined) {
      await replaceRolePermissions(id, validatedPermissionIds, transaction);
    }
  });

  const updatedRole = await Role.findByPk(id);
  return toDomainRole(updatedRole);
};

/**
 * DELETE /api/roles/:id - Delete a role.
 * Rules:
 *  - System roles (is_system = true) can never be deleted.
 *  - Roles referenced by user_roles / role_permissions / file_role_access
 *    are kept intact (future-compatibility safety guard).
 */
const deleteRole = async (id) => {
  const role = await Role.findByPk(id);
  if (!role) {
    throw new RoleServiceError('Role not found', 404);
  }

  if (role.is_system) {
    throw new RoleServiceError('System roles cannot be deleted', 400);
  }

  const [userCount, permissionCount, fileAccessCount] = await Promise.all([
    UserRole.count({ where: { role_id: id } }),
    RolePermission.count({ where: { role_id: id } }),
    FileRoleAccess.count({ where: { role_id: id } })
  ]);

  if (userCount > 0) {
    throw new RoleServiceError('Role is assigned to users and cannot be deleted', 400);
  }
  if (permissionCount > 0) {
    throw new RoleServiceError('Role has permissions assigned and cannot be deleted', 400);
  }
  if (fileAccessCount > 0) {
    throw new RoleServiceError('Role is referenced by file access rules and cannot be deleted', 400);
  }

  await role.destroy();
};

module.exports = {
  RoleServiceError,
  getAllRoles,
  getRoleById,
  createRole,
  updateRole,
  deleteRole
};
