'use strict';

const db = require('../models');
const { User, Role, UserRole } = db;
const { Op } = require('sequelize');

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
        role: primaryRole ? primaryRole.display_name : 'Administrator',
        role_name: primaryRole ? primaryRole.name : 'administrator',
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
      error: error.message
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
        role: primaryRole ? primaryRole.display_name : 'Administrator',
        role_name: primaryRole ? primaryRole.name : 'administrator',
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
      error: error.message
    });
  }
};

/**
 * POST /api/users - Create a user
 */
exports.createUser = async (req, res) => {
  try {
    const {
      username,
      email,
      phone,
      password,
      first_name,
      last_name,
      role_name,
      is_active
    } = req.body;

    if (!username || !email || !password || !first_name) {
      return res.status(400).json({
        success: false,
        message: 'Username, email, password, and first name are required'
      });
    }

    const existingUser = await User.findOne({ where: { username } });
    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: 'Username already exists'
      });
    }

    const existingEmail = await User.findOne({ where: { email } });
    if (existingEmail) {
      return res.status(409).json({
        success: false,
        message: 'Email already exists'
      });
    }

    let role = null;
    if (role_name) {
      role = await Role.findOne({ where: { name: role_name } });
      if (!role) {
        role = await Role.findOne({ where: { display_name: role_name } });
      }
    }

    if (!role) {
      role = await Role.findOne({ where: { name: 'administrator' } });
    }

    const newUser = await User.create({
      username,
      email,
      phone: phone || null,
      password_hash: password,
      first_name,
      last_name: last_name || null,
      is_active: is_active !== undefined ? is_active : true
    });

    if (role) {
      await UserRole.create({
        user_id: newUser.id,
        role_id: role.id,
        assigned_at: new Date()
      });
    }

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
        role: role ? role.display_name : 'Administrator',
        role_name: role ? role.name : 'administrator',
        status: newUser.is_active ? 'Active' : 'Inactive',
        is_active: newUser.is_active,
        created_at: newUser.created_at,
        updated_at: newUser.updated_at
      }
    });
  } catch (error) {
    console.error('Create user error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to create user',
      error: error.message
    });
  }
};

/**
 * PUT /api/users/:id - Update a user
 */
exports.updateUser = async (req, res) => {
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

    const {
      username,
      email,
      phone,
      password,
      first_name,
      last_name,
      role_name,
      is_active
    } = req.body;

    if (username && username !== user.username) {
      const existingUser = await User.findOne({ where: { username } });
      if (existingUser) {
        return res.status(409).json({
          success: false,
          message: 'Username already exists'
        });
      }
    }

    if (email && email !== user.email) {
      const existingEmail = await User.findOne({ where: { email } });
      if (existingEmail) {
        return res.status(409).json({
          success: false,
          message: 'Email already exists'
        });
      }
    }

    const updateData = {};
    if (username !== undefined) updateData.username = username;
    if (email !== undefined) updateData.email = email;
    if (phone !== undefined) updateData.phone = phone || null;
    if (password) updateData.password_hash = password;
    if (first_name !== undefined) updateData.first_name = first_name;
    if (last_name !== undefined) updateData.last_name = last_name || null;
    if (is_active !== undefined) updateData.is_active = is_active;

    await User.update(updateData, { where: { id } });

    if (role_name) {
      await UserRole.destroy({ where: { user_id: id } });

      let role = await Role.findOne({ where: { name: role_name } });
      if (!role) {
        role = await Role.findOne({ where: { display_name: role_name } });
      }
      if (!role) {
        role = await Role.findOne({ where: { name: 'administrator' } });
      }

      if (role) {
        await UserRole.create({
          user_id: id,
          role_id: role.id,
          assigned_at: new Date()
        });
      }
    }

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
        role: primaryRole ? primaryRole.display_name : 'Administrator',
        role_name: primaryRole ? primaryRole.name : 'administrator',
        status: updatedUser.is_active ? 'Active' : 'Inactive',
        is_active: updatedUser.is_active,
        created_at: updatedUser.created_at,
        updated_at: updatedUser.updated_at
      }
    });
  } catch (error) {
    console.error('Update user error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to update user',
      error: error.message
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
      error: error.message
    });
  }
};