'use strict';

const db = require('../models');
const { Op } = require('sequelize');
const { User, Role, UserRole } = db;
const { hashPassword, isStrongPassword } = require('../security/password');
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const normalizePhone = value => {
  if (typeof value !== 'string') return null;
  const compact = value.trim().replace(/[\s()-]/g, '');
  if (/^\d{10}$/.test(compact)) return `+91${compact}`;
  return /^\+\d{7,15}$/.test(compact) ? compact : null;
};
const findInternalIdentity = (field, value, excludeId) => User.findOne({
  where: { [field]: value, ...(excludeId == null ? {} : { id: { [Op.ne]: excludeId } }) },
  include: [{ model: Role, as: 'Roles', attributes: ['id'], through: { attributes: [] }, where: { name: { [Op.ne]: 'customer' } }, required: true }]
});

/**
 * GET /api/users - Retrieve all users
 */
exports.getAllUsers = async (req, res) => {
  try {
    const users = await User.findAll({
      attributes: [
        'id', 'username', 'email', 'phone', 'first_name', 'last_name',
        'is_active', 'created_at', 'updated_at'
      ],
      include: [
        {
          model: Role,
          as: 'Roles',
          attributes: ['id', 'name', 'display_name'],
          through: { attributes: [] }
        }
      ],
      where: { deleted_at: null },
      order: [['created_at', 'DESC']]
    });

    const transformedUsers = users.map(user => {
      const roles = user.Roles || [];
      const primaryRole = roles.length > 0 ? roles[0] : null;
      return {
        id: user.id,
        user_id: `USR-${String(user.id).padStart(3, '0')}`,
        name: `${user.first_name || ''} ${user.last_name || ''}`.trim() || user.username,
        username: user.username,
        email: user.email,
        contact_number: user.phone || '',
        roles: roles.map(role => ({ id: role.id, name: role.name, display_name: role.display_name })),
        role: primaryRole ? primaryRole.display_name : 'Customer',
        role_name: primaryRole ? primaryRole.name : 'customer',
        status: user.is_active ? 'Active' : 'Inactive',
        is_active: user.is_active,
        created_at: user.created_at,
        updated_at: user.updated_at
      };
    });

    return res.json({
      success: true,
      message: 'Users retrieved successfully',
      data: transformedUsers
    });
  } catch (error) {
    console.error('Get all users error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve users',
    });
  }
};

/**
 * GET /api/users/:id - Retrieve one user
 */
exports.getUserById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!id || isNaN(parseInt(id))) {
      return res.status(400).json({
        success: false,
        message: 'Invalid user ID'
      });
    }

    const user = await User.findOne({
      attributes: [
        'id', 'username', 'email', 'phone', 'first_name', 'last_name',
        'is_active', 'created_at', 'updated_at'
      ],
      include: [
        {
          model: Role,
          as: 'Roles',
          attributes: ['id', 'name', 'display_name'],
          through: { attributes: [] }
        }
      ],
      where: { id, deleted_at: null }
    });

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    const roles = user.Roles || [];
    const primaryRole = roles.length > 0 ? roles[0] : null;

    return res.json({
      success: true,
      message: 'User retrieved successfully',
      data: {
        id: user.id,
        user_id: `USR-${String(user.id).padStart(3, '0')}`,
        name: `${user.first_name || ''} ${user.last_name || ''}`.trim() || user.username,
        username: user.username,
        email: user.email,
        contact_number: user.phone || '',
        roles: roles.map(role => ({ id: role.id, name: role.name, display_name: role.display_name })),
        role: primaryRole ? primaryRole.display_name : 'Customer',
        role_name: primaryRole ? primaryRole.name : 'customer',
        status: user.is_active ? 'Active' : 'Inactive',
        is_active: user.is_active,
        created_at: user.created_at,
        updated_at: user.updated_at
      }
    });
  } catch (error) {
    console.error('Get user by ID error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve user',
    });
  }
};

/**
 * POST /api/users - Create a user
 */
exports.createUser = async (req, res) => {
  try {
    if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
      return res.status(400).json({ success: false, message: 'User details are required' });
    }
    const {
      username,
      email,
      phone,
      password,
      first_name,
      last_name,
      role_name,
      role_ids,
      is_active
    } = req.body;

    if (!first_name) {
      return res.status(400).json({
        success: false,
        message: 'Full name is required'
      });
    }
    if ((username != null && (typeof username !== 'string' || username.trim().length > 100))
      || (email != null && email !== '' && (typeof email !== 'string' || email.trim().length > 254 || !EMAIL_PATTERN.test(email.trim())))
      || typeof first_name !== 'string' || !first_name.trim() || first_name.trim().length > 100
      || (last_name != null && (typeof last_name !== 'string' || last_name.trim().length > 100))
      || (phone != null && (typeof phone !== 'string' || phone.trim().length > 20))
      || (is_active !== undefined && typeof is_active !== 'boolean')) {
      return res.status(400).json({ success: false, message: 'One or more user fields are invalid' });
    }
    /* password validation is conditional on the assigned roles */
    if (password && !isStrongPassword(password)) {
      return res.status(400).json({ success: false, message: 'Password must be 10–128 characters and contain a letter and a number' });
    }
    let passwordHash = password ? await hashPassword(password) : null;
    let normalizedUsername = username?.trim() || null;
    let normalizedEmail = email?.trim().toLowerCase() || null;

    let assignedRoles = [];
    if (role_ids !== undefined) {
      if (!Array.isArray(role_ids)) {
        return res.status(400).json({ success: false, message: 'role_ids must be an array' });
      }
      const requestedRoleIds = [...new Set(role_ids)];
      assignedRoles = await Role.findAll({ where: { id: requestedRoleIds }, attributes: ['id', 'name', 'display_name'] });
      const foundIds = new Set(assignedRoles.map(role => String(role.id)));
      const invalidIds = requestedRoleIds.filter(roleId => !foundIds.has(String(roleId)));
      if (invalidIds.length > 0) {
        return res.status(400).json({
          success: false,
          message: `Invalid role IDs: ${invalidIds.join(', ')}`
        });
      }
    } else if (role_name) {
      let role = await Role.findOne({ where: { name: role_name } });
      if (!role) {
        role = await Role.findOne({ where: { display_name: role_name } });
      }
      if (role) {
        assignedRoles = [role];
      }
    }

    if (!assignedRoles.length) return res.status(400).json({ success: false, message: 'Select at least one role' });
    const internal = assignedRoles.some(role => role.name.toLowerCase() !== 'customer');
    const normalizedPhone = normalizePhone(phone);
    if (!normalizedPhone) return res.status(400).json({ success: false, message: 'Enter a valid phone number' });
    if (internal && (!normalizedUsername || !normalizedEmail || !password)) return res.status(400).json({ success: false, message: 'Username, email, and password are required for internal users' });
    if (internal && !EMAIL_PATTERN.test(normalizedEmail)) return res.status(400).json({ success: false, message: 'Enter a valid email address' });
    if (!internal) { normalizedUsername = null; normalizedEmail = null; passwordHash = null; }
    if (normalizedUsername && await findInternalIdentity('username', normalizedUsername)) return res.status(409).json({ success: false, message: 'Username already exists' });
    if (normalizedEmail && await findInternalIdentity('email', normalizedEmail)) return res.status(409).json({ success: false, message: 'Email already exists' });

    const newUser = await db.sequelize.transaction(async transaction => {
      const user = await User.create({
        username: normalizedUsername, email: normalizedEmail, phone: normalizedPhone, password_hash: passwordHash,
        first_name: first_name.trim(), last_name: last_name ? last_name.trim() : null,
        is_active: is_active !== undefined ? is_active : true
      }, { transaction });
      await user.setRoles(assignedRoles, { through: { assigned_at: new Date() }, transaction });
      return user;
    });

    const rolesData = assignedRoles.map(r => ({
      id: r.id,
      name: r.name,
      display_name: r.display_name
    }));

    return res.status(201).json({
      success: true,
      message: 'User created successfully',
      data: {
        id: newUser.id,
        user_id: `USR-${String(newUser.id).padStart(3, '0')}`,
        name: `${newUser.first_name} ${newUser.last_name || ''}`.trim(),
        username: newUser.username,
        email: newUser.email,
        contact_number: newUser.phone || '',
        roles: rolesData,
        role: rolesData.length > 0 ? rolesData[0].display_name : 'Customer',
        role_name: rolesData.length > 0 ? rolesData[0].name : 'customer',
        status: newUser.is_active ? 'Active' : 'Inactive',
        is_active: newUser.is_active,
        created_at: newUser.created_at,
        updated_at: newUser.updated_at
      }
    });
  } catch (error) {
    console.error('Create user error:', error);
    if (error?.name === 'SequelizeUniqueConstraintError') return res.status(409).json({ success: false, message: 'Username or email already exists' });
    return res.status(500).json({
      success: false,
      message: 'Failed to create user',
    });
  }
};

/**
 * PUT /api/users/:id - Update a user
 */
exports.updateUser = async (req, res) => {
  try {
    if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
      return res.status(400).json({ success: false, message: 'User details are required' });
    }
    const { id } = req.params;

    if (!id || isNaN(parseInt(id))) {
      return res.status(400).json({
        success: false,
        message: 'Invalid user ID'
      });
    }

    const user = await User.findOne({ where: { id, deleted_at: null } });

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    const {
      username,
      email,
      phone,
      password,
      first_name,
      last_name,
      role_name, role_ids,
      is_active
    } = req.body;

    if ((username !== undefined && username !== null && (typeof username !== 'string' || username.trim().length > 100))
      || (email !== undefined && email !== null && email !== '' && (typeof email !== 'string' || email.trim().length > 254 || !EMAIL_PATTERN.test(email.trim())))
      || (first_name !== undefined && (typeof first_name !== 'string' || !first_name.trim() || first_name.trim().length > 100))
      || (last_name != null && (typeof last_name !== 'string' || last_name.trim().length > 100))
      || (phone != null && (typeof phone !== 'string' || phone.trim().length > 20))
      || (is_active !== undefined && typeof is_active !== 'boolean')) {
      return res.status(400).json({ success: false, message: 'One or more user fields are invalid' });
    }

    const normalizedUsername = typeof username === 'string' ? username.trim() || null : username;
    const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() || null : email;
    if (normalizedUsername && normalizedUsername !== user.username) {
      const existingUser = await findInternalIdentity('username', normalizedUsername, id);
      if (existingUser) {
        return res.status(409).json({
          success: false,
          message: 'Username already exists'
        });
      }
    }

    if (normalizedEmail && normalizedEmail !== user.email) {
      const existingEmail = await findInternalIdentity('email', normalizedEmail, id);
      if (existingEmail) {
        return res.status(409).json({
          success: false,
          message: 'Email already exists'
        });
      }
    }

    const updateData = {};
    if (username !== undefined) updateData.username = normalizedUsername;
    if (email !== undefined) updateData.email = normalizedEmail;
    if (phone !== undefined) {
      const normalizedPhone = normalizePhone(phone);
      if (!normalizedPhone) return res.status(400).json({ success: false, message: 'Enter a valid phone number' });
      updateData.phone = normalizedPhone;
    }
    if (password) {
      if (!isStrongPassword(password)) {
        return res.status(400).json({ success: false, message: 'Password must be 10–128 characters and contain a letter and a number' });
      }
      updateData.password_hash = await hashPassword(password);
    }
    if (first_name !== undefined) updateData.first_name = first_name.trim();
    if (last_name !== undefined) updateData.last_name = last_name ? last_name.trim() : null;
    if (is_active !== undefined) updateData.is_active = is_active;

    let rolesToAssign;
    if (role_ids !== undefined) {
      if (!Array.isArray(role_ids)) return res.status(400).json({ success: false, message: 'role_ids must be an array' });
      if (!role_ids.length) return res.status(400).json({ success: false, message: 'Assign at least one role' });
      const requestedRoleIds = [...new Set(role_ids)];
      rolesToAssign = await Role.findAll({ where: { id: requestedRoleIds } });
      const foundIds = new Set(rolesToAssign.map(role => String(role.id)));
      const invalidIds = requestedRoleIds.filter(roleId => !foundIds.has(String(roleId)));
      if (invalidIds.length) return res.status(400).json({ success: false, message: `Invalid role IDs: ${invalidIds.join(', ')}` });
    } else if (role_name !== undefined) {
      let role = await Role.findOne({ where: { name: role_name } });
      if (!role) {
        role = await Role.findOne({ where: { display_name: role_name } });
      }
      if (!role) return res.status(400).json({ success: false, message: 'Invalid role name' });
      rolesToAssign = [role];
    }

    if (rolesToAssign?.some(role => role.name.toLowerCase() !== 'customer')) {
      const nextUsername = normalizedUsername === undefined ? user.username : normalizedUsername;
      const nextEmail = normalizedEmail === undefined ? user.email : normalizedEmail;
      if (!nextUsername || !nextEmail) return res.status(400).json({ success: false, message: 'Username and email are required for internal users' });
      if (!user.password_hash && !password) return res.status(400).json({ success: false, message: 'Password is required for internal users' });
      if (await findInternalIdentity('username', nextUsername, id)) return res.status(409).json({ success: false, message: 'Username already exists' });
      if (await findInternalIdentity('email', nextEmail, id)) return res.status(409).json({ success: false, message: 'Email already exists' });
    }
    if (rolesToAssign?.length && rolesToAssign.every(role => role.name.toLowerCase() === 'customer')) {
      updateData.username = null;
      updateData.email = null;
    }

    await db.sequelize.transaction(async transaction => {
      const customerOnly = rolesToAssign?.length && rolesToAssign.every(role => role.name.toLowerCase() === 'customer');
      if (customerOnly && rolesToAssign !== undefined) await user.setRoles(rolesToAssign, { through: { assigned_at: new Date() }, transaction });
      await User.update(updateData, { where: { id }, transaction });
      if (!customerOnly && rolesToAssign !== undefined) await user.setRoles(rolesToAssign, { through: { assigned_at: new Date() }, transaction });
      if (password || is_active === false) {
        await db.UserSession.update({ revoked_at: new Date() }, { where: { user_id: id, revoked_at: null }, transaction });
      }
    });

    const updatedUser = await User.findOne({
      attributes: [
        'id', 'username', 'email', 'phone', 'first_name', 'last_name',
        'is_active', 'created_at', 'updated_at'
      ],
      include: [
        {
          model: Role,
          as: 'Roles',
          attributes: ['id', 'name', 'display_name'],
          through: { attributes: [] }
        }
      ],
      where: { id, deleted_at: null }
    });

    const roles = updatedUser.Roles || [];
    const primaryRole = roles.length > 0 ? roles[0] : null;

    return res.json({
      success: true,
      message: 'User updated successfully',
      data: {
        id: updatedUser.id,
        user_id: `USR-${String(updatedUser.id).padStart(3, '0')}`,
        name: `${updatedUser.first_name || ''} ${updatedUser.last_name || ''}`.trim() || updatedUser.username,
        username: updatedUser.username,
        email: updatedUser.email,
        contact_number: updatedUser.phone || '',
        roles: roles.map(role => ({ id: role.id, name: role.name, display_name: role.display_name })),
        role: primaryRole ? primaryRole.display_name : 'Customer',
        role_name: primaryRole ? primaryRole.name : 'customer',
        status: updatedUser.is_active ? 'Active' : 'Inactive',
        is_active: updatedUser.is_active,
        created_at: updatedUser.created_at,
        updated_at: updatedUser.updated_at
      }
    });
  } catch (error) {
    console.error('Update user error:', error);
    if (error?.name === 'SequelizeUniqueConstraintError') return res.status(409).json({ success: false, message: 'Username or email already exists' });
    return res.status(500).json({
      success: false,
      message: 'Failed to update user',
    });
  }
};

/**
 * GET /api/users/:id/roles - Retrieve a user's roles
 */
exports.getUserRoles = async (req, res) => {
  try {
    const user = await User.findOne({
      where: { id: req.params.id, deleted_at: null },
      include: [{
        model: Role,
        as: 'Roles',
        attributes: ['id', 'name', 'display_name'],
        through: { attributes: [] }
      }]
    });

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    return res.json({
      success: true,
      message: 'User roles retrieved successfully',
      data: user.Roles || []
    });
  } catch (error) {
    console.error('Get user roles error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve user roles',
    });
  }
};

/**
 * PUT /api/users/:id/roles - Replace a user's roles
 */
exports.updateUserRoles = async (req, res) => {
  try {
    const { role_ids } = req.body;
    if (!Array.isArray(role_ids)) {
      return res.status(400).json({
        success: false,
        message: 'role_ids must be an array'
      });
    }
    if (!role_ids.length) return res.status(400).json({ success: false, message: 'Assign at least one role' });

    const user = await User.findOne({ where: { id: req.params.id, deleted_at: null } });
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    const roles = await Role.findAll({
      where: { id: [...new Set(role_ids)] },
      attributes: ['id', 'name', 'display_name']
    });
    const foundIds = new Set(roles.map(role => String(role.id)));
    const invalidIds = [...new Set(role_ids)].filter(id => !foundIds.has(String(id)));
    if (invalidIds.length) {
      return res.status(400).json({
        success: false,
        message: `Invalid role IDs: ${invalidIds.join(', ')}`
      });
    }

    if (roles.some(role => role.name.toLowerCase() !== 'customer') && (!user.username || !user.email || !user.password_hash)) {
      return res.status(400).json({ success: false, message: 'Add internal email, username, and password before assigning an internal role' });
    }

    await db.sequelize.transaction(async transaction => {
      await user.setRoles(roles, { through: { assigned_at: new Date() }, transaction });
    });
    return res.json({
      success: true,
      message: 'User roles updated successfully',
      data: roles
    });
  } catch (error) {
    console.error('Update user roles error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to update user roles',
    });
  }
};

/**
 * DELETE /api/users/:id - Delete a user (soft delete)
 */
exports.deleteUser = async (req, res) => {
  try {
    const { id } = req.params;

    if (!id || isNaN(parseInt(id))) {
      return res.status(400).json({
        success: false,
        message: 'Invalid user ID'
      });
    }

    const user = await User.findOne({ where: { id, deleted_at: null } });

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    await User.update(
      { deleted_at: new Date(), is_active: false },
      { where: { id } }
    );

    await db.UserSession.update({ revoked_at: new Date() }, { where: { user_id: id, revoked_at: null } });
    await UserRole.destroy({ where: { user_id: id } });

    return res.json({
      success: true,
      message: 'User deleted successfully'
    });
  } catch (error) {
    console.error('Delete user error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to delete user',
    });
  }
};
