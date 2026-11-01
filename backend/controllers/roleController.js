'use strict';

const roleService = require('../services/roleService');
const { RoleServiceError } = roleService;
const db = require('../models');
const { Role, Permission, RolePermission } = db;

exports.getPermissions = async (req, res) => {
  try {
    const permissions = await Permission.findAll({
      attributes: ['id', 'name', 'display_name', 'description', 'module'],
      order: [['module', 'ASC'], ['name', 'ASC']]
    });
    return res.json({ success: true, message: 'Permissions retrieved successfully', data: permissions });
  } catch (error) {
    return handleError(res, error, 'Failed to retrieve permissions');
  }
};

/**
 * Maps thrown errors to a consistent { success: false, message } response.
 * Domain errors keep their status code; everything else becomes a 500.
 */
const handleError = (res, error, fallbackMessage) => {
  if (error instanceof RoleServiceError) {
    return res.status(error.statusCode || 400).json({
      success: false,
      message: error.message
    });
  }
  if (error && error.name === 'SequelizeUniqueConstraintError') {
    return res.status(409).json({
      success: false,
      message: 'Role name already exists'
    });
  }
  console.error(`${fallbackMessage}:`, error);
  return res.status(500).json({
    success: false,
    message: fallbackMessage
  });
};

/**
 * GET /api/roles - Retrieve all roles
 */
exports.getAllRoles = async (req, res) => {
  try {
    const roles = await roleService.getAllRoles();
    return res.json({
      success: true,
      message: 'Roles retrieved successfully',
      data: roles
    });
  } catch (error) {
    return handleError(res, error, 'Failed to retrieve roles');
  }
};

/**
 * GET /api/roles/:id - Retrieve a single role by ID
 */
exports.getRoleById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!id || isNaN(parseInt(id))) {
      return res.status(400).json({
        success: false,
        message: 'Invalid role ID'
      });
    }

    const role = await roleService.getRoleById(id);

    if (!role) {
      return res.status(404).json({
        success: false,
        message: 'Role not found'
      });
    }

    return res.json({
      success: true,
      message: 'Role retrieved successfully',
      data: role
    });
  } catch (error) {
    return handleError(res, error, 'Failed to retrieve role');
  }
};

/**
 * POST /api/roles - Create a role
 */
exports.createRole = async (req, res) => {
  try {
    const { name, display_name, description, is_system, permissionIds } = req.body || {};

    const trimmedName = typeof name === 'string' ? name.trim() : '';
    const trimmedDisplayName = typeof display_name === 'string' ? display_name.trim() : '';
    const trimmedDescription = typeof description === 'string' ? description.trim() : '';

    if (!trimmedName) {
      return res.status(400).json({
        success: false,
        message: 'Role name is required'
      });
    }
    if (!trimmedDisplayName) {
      return res.status(400).json({
        success: false,
        message: 'Display name is required'
      });
    }
    if (trimmedName.length > 100) {
      return res.status(400).json({
        success: false,
        message: 'Role name must be at most 100 characters'
      });
    }
    if (trimmedDisplayName.length > 150) {
      return res.status(400).json({
        success: false,
        message: 'Display name must be at most 150 characters'
      });
    }
    if (trimmedDescription.length > 255) {
      return res.status(400).json({
        success: false,
        message: 'Description must be at most 255 characters'
      });
    }
    if (permissionIds !== undefined && !Array.isArray(permissionIds)) {
      return res.status(400).json({ success: false, message: 'permissionIds must be an array' });
    }

    const role = await roleService.createRole({
      name: trimmedName,
      display_name: trimmedDisplayName,
      description: trimmedDescription,
      is_system,
      permissionIds
    });

    return res.status(201).json({
      success: true,
      message: 'Role created successfully',
      data: role
    });
  } catch (error) {
    return handleError(res, error, 'Failed to create role');
  }
};

/**
 * PUT /api/roles/:id - Update a role
 */
exports.updateRole = async (req, res) => {
  try {
    const { id } = req.params;

    if (!id || isNaN(parseInt(id))) {
      return res.status(400).json({
        success: false,
        message: 'Invalid role ID'
      });
    }

    const { name, display_name, description, is_system, permissionIds } = req.body || {};

    const trimmedName = typeof name === 'string' ? name.trim() : name;
    const trimmedDisplayName = typeof display_name === 'string' ? display_name.trim() : display_name;
    const trimmedDescription = typeof description === 'string' ? description.trim() : description;

    // Only validate fields that were actually provided.
    if (trimmedName !== undefined && !trimmedName) {
      return res.status(400).json({
        success: false,
        message: 'Role name is required'
      });
    }
    if (trimmedDisplayName !== undefined && !trimmedDisplayName) {
      return res.status(400).json({
        success: false,
        message: 'Display name is required'
      });
    }
    if (typeof trimmedName === 'string' && trimmedName.length > 100) {
      return res.status(400).json({
        success: false,
        message: 'Role name must be at most 100 characters'
      });
    }
    if (typeof trimmedDisplayName === 'string' && trimmedDisplayName.length > 150) {
      return res.status(400).json({
        success: false,
        message: 'Display name must be at most 150 characters'
      });
    }
    if (typeof trimmedDescription === 'string' && trimmedDescription.length > 255) {
      return res.status(400).json({
        success: false,
        message: 'Description must be at most 255 characters'
      });
    }
    if (permissionIds !== undefined && !Array.isArray(permissionIds)) {
      return res.status(400).json({ success: false, message: 'permissionIds must be an array' });
    }

    const role = await roleService.updateRole(id, {
      name: trimmedName,
      display_name: trimmedDisplayName,
      description: trimmedDescription,
      is_system,
      permissionIds
    });

    return res.json({
      success: true,
      message: 'Role updated successfully',
      data: role
    });
  } catch (error) {
    return handleError(res, error, 'Failed to update role');
  }
};

/**
 * /**
 * GET /api/roles/:id/permissions - Retrieve permissions assigned to a role
 */
exports.getRolePermissions = async (req, res) => {
  try {
    const { id } = req.params;

    if (!id || isNaN(parseInt(id))) {
      return res.status(400).json({
        success: false,
        message: 'Invalid role ID'
      });
    }

    const role = await Role.findByPk(id);
    if (!role) {
      return res.status(404).json({
        success: false,
        message: 'Role not found'
      });
    }

    const permissions = await Permission.findAll({
      attributes: ['id', 'name', 'display_name', 'description', 'module', 'created_at'],
      include: [
        {
          model: Role,
          as: 'Roles',
          attributes: [],
          where: { id },
          through: { attributes: [] }
        }
      ],
      order: [['module', 'ASC'], ['name', 'ASC']]
    });

    return res.json({
      success: true,
      message: 'Role permissions retrieved successfully',
      data: permissions
    });
  } catch (error) {
    console.error('Get role permissions error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve role permissions'
    });
  }
};

/**
 * PUT /api/roles/:id/permissions - Replace permissions assigned to a role
 */
exports.updateRolePermissions = async (req, res) => {
  try {
    const { id } = req.params;

    if (!id || isNaN(parseInt(id))) {
      return res.status(400).json({
        success: false,
        message: 'Invalid role ID'
      });
    }

    const role = await Role.findByPk(id);
    if (!role) {
      return res.status(404).json({
        success: false,
        message: 'Role not found'
      });
    }

    const { permissionIds } = req.body || {};

    if (!Array.isArray(permissionIds)) {
      return res.status(400).json({
        success: false,
        message: 'permissionIds must be an array'
      });
    }

    // Validate all permission IDs exist
    if (permissionIds.length > 0) {
      const existingPermissions = await Permission.findAll({
        where: { id: permissionIds },
        attributes: ['id']
      });
      const existingIds = existingPermissions.map(p => p.id);
      const invalidIds = permissionIds.filter(pid => !existingIds.includes(pid));
      if (invalidIds.length > 0) {
        return res.status(400).json({
          success: false,
          message: `Invalid permission IDs: ${invalidIds.join(', ')}`
        });
      }
    }

    // Use a transaction to replace all role-permission mappings
    await db.sequelize.transaction(async (t) => {
      // Remove all existing mappings for this role
      await RolePermission.destroy({ where: { role_id: id }, transaction: t });

      // Create new mappings
      if (permissionIds.length > 0) {
        const mappings = permissionIds.map(permissionId => ({
          role_id: id,
          permission_id: permissionId,
          granted_at: new Date()
        }));
        await RolePermission.bulkCreate(mappings, { transaction: t });
      }
    });

    // Return the updated permissions
    const updatedPermissions = await Permission.findAll({
      attributes: ['id', 'name', 'display_name', 'description', 'module', 'created_at'],
      include: [
        {
          model: Role,
          as: 'Roles',
          attributes: [],
          where: { id },
          through: { attributes: [] }
        }
      ],
      order: [['module', 'ASC'], ['name', 'ASC']]
    });

    return res.json({
      success: true,
      message: 'Role permissions updated successfully',
      data: updatedPermissions
    });
  } catch (error) {
    console.error('Update role permissions error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to update role permissions'
    });
  }
};

/** DELETE /api/roles/:id - Delete a role
 */
exports.deleteRole = async (req, res) => {
  try {
    const { id } = req.params;

    if (!id || isNaN(parseInt(id))) {
      return res.status(400).json({
        success: false,
        message: 'Invalid role ID'
      });
    }

    await roleService.deleteRole(id);

    return res.json({
      success: true,
      message: 'Role deleted successfully'
    });
  } catch (error) {
    return handleError(res, error, 'Failed to delete role');
  }
};
