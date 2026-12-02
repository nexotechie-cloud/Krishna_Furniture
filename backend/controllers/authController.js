'use strict';

const { randomBytes } = require('node:crypto');
const db = require('../models');
const { hashPassword, verifyPassword, isStrongPassword, isScryptHash, verifyLegacyPlaintext } = require('../security/password');
const { isTestModeEnabled } = require('../security/authConfig');
const { createSession, clearSessionCookie } = require('../services/sessionService');
const { getEffectivePermissionNames, restrictTestModePermissions } = require('../services/permissionService');
const customerActivity = require('../services/customerActivityService');

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DUMMY_PASSWORD = 'DummyPasswordForTiming0';
let dummyPasswordHash;

class AuthError extends Error {
  constructor(statusCode, message) { super(message); this.statusCode = statusCode; }
}

function publicUser(user) {
  return { id: user.id, username: user.username, email: user.email, name: `${user.first_name || ''} ${user.last_name || ''}`.trim() };
}

async function getAssignedRoles(userId) {
  const assignments = await db.UserRole.findAll({
    where: { user_id: userId }, attributes: [],
    include: [{ model: db.Role, as: 'RoleId', attributes: ['name', 'display_name'], where: { is_active: true }, required: true }]
  });
  return assignments.map(assignment => assignment.RoleId).filter(Boolean);
}

async function getUserAccess(userId, testMode = false) {
  const roles = await getAssignedRoles(userId);
  const assignedPermissions = await getEffectivePermissionNames(userId);
  return {
    roles: roles.map(role => role.display_name || role.name),
    permissions: testMode ? restrictTestModePermissions(assignedPermissions) : assignedPermissions
  };
}

async function getCustomerRole(transaction) {
  let role = await db.Role.findOne({ where: { name: 'customer' }, transaction, lock: transaction.LOCK.UPDATE });
  if (!role) {
    role = await db.Role.create({ name: 'customer', display_name: 'Customer', description: 'Default customer account', is_system: true, is_active: true }, { transaction });
  }
  if (!role.is_active) throw new AuthError(503, 'Customer registration is temporarily unavailable');
  const mappings = await db.RolePermission.findAll({
    where: { role_id: role.id }, attributes: [], transaction,
    include: [{ model: db.Permission, as: 'PermissionId', attributes: ['name'], required: true }]
  });
  if (mappings.some(mapping => {
    const name = mapping.PermissionId?.name || '';
    return name.startsWith('pages.') || name.startsWith('dashboard.');
  })) throw new AuthError(503, 'Customer role must not include administrator permissions');
  return role;
}

function validateRegistration(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw new AuthError(400, 'Registration details are required');
  const allowed = new Set(['fullName', 'name', 'email', 'password', 'phone']);
  if (Object.keys(body).some(key => !allowed.has(key))) throw new AuthError(400, 'Registration contains unsupported fields');
  const rawName = body.fullName ?? body.name;
  const name = typeof rawName === 'string' ? rawName.trim() : '';
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = typeof body.password === 'string' ? body.password : '';
  const phone = body.phone == null ? null : (typeof body.phone === 'string' ? body.phone.trim() : 'invalid');
  if (name.length < 2 || name.length > 150) throw new AuthError(400, 'Full name must be between 2 and 150 characters');
  if (email.length > 254 || !EMAIL_PATTERN.test(email)) throw new AuthError(400, 'Enter a valid email address');
  if (!isStrongPassword(password)) throw new AuthError(400, 'Password must be 10–128 characters and contain a letter and a number');
  if (phone === 'invalid' || (phone && phone.length > 20)) throw new AuthError(400, 'Phone number must be at most 20 characters');
  return { name, email, password, phone: phone || null };
}

function makeUsername(email) {
  const localPart = email.split('@')[0].toLowerCase().replace(/[^a-z0-9._-]/g, '').slice(0, 68) || 'account';
  return `cust_${localPart}_${randomBytes(4).toString('hex')}`.slice(0, 100);
}

function handleAuthError(res, error, fallback) {
  if (error instanceof AuthError) return res.status(error.statusCode).json({ success: false, message: error.message });
  if (error?.name === 'SequelizeUniqueConstraintError' || error?.name === 'SequelizeForeignKeyConstraintError') {
    return res.status(409).json({ success: false, message: 'An account with these details already exists' });
  }
  console.error(`${fallback}:`, error);
  return res.status(500).json({ success: false, message: fallback });
}

exports.getConfig = (req, res) => res.json({
  success: true,
  testModeEnabled: isTestModeEnabled(),
  testLoginAvailable: isTestModeEnabled() && Boolean(process.env.AUTH_TEST_USER_EMAIL)
});

exports.register = async (req, res) => {
  try {
    const { name, email, password, phone } = validateRegistration(req.body);
    const passwordHash = await hashPassword(password);
    const nameParts = name.split(/\s+/);
    const firstName = nameParts.shift();
    const lastName = nameParts.join(' ') || null;
    const user = await db.sequelize.transaction(async transaction => {
      const existing = await db.User.findOne({ where: { email }, transaction, lock: transaction.LOCK.UPDATE });
      if (existing) throw new AuthError(409, 'An account with this email already exists');
      const role = await getCustomerRole(transaction);
      const created = await db.User.create({
        username: makeUsername(email), email, phone, password_hash: passwordHash,
        first_name: firstName, last_name: lastName, is_active: true
      }, { transaction });
      await created.setRoles([role], { transaction, through: { assigned_at: new Date(), assigned_by: null } });
      const customer = await db.Customer.findOne({ where: { email }, transaction, lock: transaction.LOCK.UPDATE });
      if (customer) await customer.update({ full_name: name, phone, is_active: true, deleted_at: null }, { transaction });
      else await db.Customer.create({ full_name: name, email, phone, is_active: true }, { transaction });
      return created;
    });
    const registeredCustomer = await db.Customer.findOne({ where: { email } });
    if (registeredCustomer) await customerActivity.recordRegistration(registeredCustomer).catch(error => console.error('Customer registration activity logging failed:', error));
    return res.status(201).json({ success: true, message: 'Registration successful', user: publicUser(user) });
  } catch (error) {
    return handleAuthError(res, error, 'Unable to complete registration');
  }
};

async function createTestSession(req, res) {
  if (!isTestModeEnabled()) throw new AuthError(401, 'Invalid email or password');
  const configuredEmail = String(process.env.AUTH_TEST_USER_EMAIL || '').trim().toLowerCase();
  if (!configuredEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(configuredEmail)) {
    throw new AuthError(503, 'Test Mode is enabled, but no valid AUTH_TEST_USER_EMAIL is configured');
  }
  const user = await db.User.findOne({
    where: { email: configuredEmail, is_active: true, deleted_at: null },
    attributes: ['id', 'username', 'email', 'first_name', 'last_name']
  });
  if (!user) throw new AuthError(503, 'Configured Test Mode account is unavailable');
  const access = await getUserAccess(user.id, true);
  const assignedNames = (await getAssignedRoles(user.id)).map(role => role.name.toLowerCase());
  if (!assignedNames.includes('customer') || assignedNames.some(name => name !== 'customer')) {
    throw new AuthError(503, 'Test Mode account must have only the Customer role');
  }
  const authSession = await createSession(user, req, res, { testMode: true });
  const customer = await customerActivity.findCustomerForUser(user);
  if (customer) await customerActivity.startSession(customer, authSession);
  return { success: true, message: 'Test Mode login successful', user: publicUser(user), ...access, testModeSession: true };
}

exports.login = async (req, res) => {
  try {
    if (req.body?.testMode === true) return res.json(await createTestSession(req, res));
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!email || !password) throw new AuthError(400, 'Email and password are required');
    if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length > 128) {
      return res.status(401).json({ success: false, message: 'Invalid email or password' });
    }
    const user = await db.User.findOne({
      where: { email, deleted_at: null },
      attributes: ['id', 'username', 'email', 'first_name', 'last_name', 'password_hash', 'is_active', 'failed_login_count', 'locked_until']
    });
    if (!user) {
      dummyPasswordHash ||= hashPassword(DUMMY_PASSWORD);
      await verifyPassword(password, await dummyPasswordHash);
      await customerActivity.recordFailedLogin(email).catch(error => console.error('Failed login activity logging failed:', error));
      throw new AuthError(401, 'Invalid email or password');
    }
    let passwordMatches = await verifyPassword(password, user.password_hash);
    const legacyPassword = !isScryptHash(user.password_hash)
      && !/^\$(?:2[aby]|argon2|pbkdf2)/i.test(user.password_hash || '');
    if (!passwordMatches && legacyPassword) passwordMatches = verifyLegacyPlaintext(password, user.password_hash);
    const locked = user.locked_until && new Date(user.locked_until).getTime() > Date.now();
    if (!user.is_active || locked || !passwordMatches) {
      if (user.is_active && !locked && !passwordMatches) {
        const attempts = Number(user.failed_login_count || 0) + 1;
        await user.update(attempts >= 5
          ? { failed_login_count: 0, locked_until: new Date(Date.now() + 15 * 60 * 1000) }
          : { failed_login_count: attempts });
      }
      await customerActivity.recordFailedLogin(email).catch(error => console.error('Failed login activity logging failed:', error));
      throw new AuthError(401, 'Invalid email or password');
    }
    const successfulLoginUpdate = { failed_login_count: 0, locked_until: null, last_login_at: new Date() };
    if (legacyPassword) {
      successfulLoginUpdate.password_hash = await hashPassword(password);
    }
    await user.update(successfulLoginUpdate);
    const authSession = await createSession(user, req, res);
    const customer = await customerActivity.findCustomerForUser(user);
    if (customer) await customerActivity.startSession(customer, authSession);
    const access = await getUserAccess(user.id);
    return res.json({ success: true, message: 'Login successful', user: publicUser(user), ...access, testModeSession: false });
  } catch (error) {
    return handleAuthError(res, error, 'Unable to log in');
  }
};

exports.logout = async (req, res) => {
  try {
    const customer = await customerActivity.findCustomerForUser(req.user);
    if (customer) await customerActivity.endSession(customer, req.authSession);
    await req.authSession.update({ revoked_at: new Date() });
    clearSessionCookie(res);
    return res.json({ success: true, message: 'Logged out successfully' });
  } catch (error) {
    console.error('Logout failed:', error);
    return res.status(500).json({ success: false, message: 'Unable to log out' });
  }
};

exports.getCurrentUser = async (req, res) => {
  try {
    const access = await getUserAccess(req.user.id, req.authMode === 'test');
    return res.json({ success: true, user: publicUser(req.user), ...access, testModeSession: req.authMode === 'test' });
  } catch (error) {
    console.error('Get current user error:', error);
    return res.status(500).json({ success: false, message: 'Failed to retrieve current user' });
  }
};
