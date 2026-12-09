'use strict';

const { randomBytes } = require('node:crypto');
const db = require('../models');
const { hashPassword, verifyPassword, isScryptHash, verifyLegacyPlaintext } = require('../security/password');
const { isTestModeEnabled, isAdminTestModeEnabled } = require('../security/authConfig');
const { createSession, clearSessionCookie, ADMIN_TEST_SESSION_TTL_MS } = require('../services/sessionService');
const { getEffectivePermissionNames, restrictTestModePermissions } = require('../services/permissionService');
const customerActivity = require('../services/customerActivityService');
const otpService = require('../services/otp/otp.service');

// ORIGINAL IMPLEMENTATION (Git HEAD) imports, retained as source:
// const { isTestModeEnabled } = require('../security/authConfig');
// const { createSession, clearSessionCookie } = require('../services/sessionService');
// NEW IMPLEMENTATION: active imports above add admin-test configuration and TTL.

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

async function getUserAccess(userId, testMode = false, customerMode = false) {
  const roles = await getAssignedRoles(userId);
  const assignedPermissions = await getEffectivePermissionNames(userId);
  return {
    roles: roles.map(role => role.display_name || role.name),
    permissions: customerMode ? [] : testMode ? restrictTestModePermissions(assignedPermissions) : assignedPermissions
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

function handleAuthError(res, error, fallback) {
  if (error instanceof AuthError) return res.status(error.statusCode).json({ success: false, message: error.message });
  if (error instanceof otpService.OtpError) return res.status(error.statusCode).json({ success: false, message: error.message });
  if (error?.name === 'SequelizeUniqueConstraintError' || error?.name === 'SequelizeForeignKeyConstraintError') {
    return res.status(409).json({ success: false, message: 'An account with these details already exists' });
  }
  console.error(`${fallback}:`, error);
  return res.status(500).json({ success: false, message: fallback });
}

function normalizeMobile(body) {
  const countryCode = typeof body?.countryCode === 'string' ? body.countryCode.replace(/\D/g, '') : '91';
  const number = typeof body?.phone === 'string' ? body.phone.replace(/\D/g, '') : '';
  if (!/^\d{1,3}$/.test(countryCode) || !/^\d{6,14}$/.test(number)) throw new AuthError(400, 'Enter a valid mobile number');
  const digits = `${countryCode}${number}`;
  if (digits.length < 8 || digits.length > 15) throw new AuthError(400, 'Enter a valid mobile number');
  return `+${digits}`;
}

const otpResponse = (result, message = 'If the number can receive a code, an OTP has been sent.') => ({ success: true, message, ...result });
const accountLookup = phone => db.User.findOne({ where: { phone, deleted_at: null, is_active: true } });

exports.requestRegisterOtp = async (req, res) => {
  try {
    const phone = normalizeMobile(req.body);
    const name = typeof req.body?.fullName === 'string' ? req.body.fullName.trim() : '';
    if (name.length < 2 || name.length > 150) throw new AuthError(400, 'Full name must be between 2 and 150 characters');
    const existing = await accountLookup(phone);
    if (existing) throw new AuthError(409, 'This mobile number already has an account. Please log in instead.');
    return res.json(otpResponse(await otpService.issue({ destination: phone, purpose: 'VERIFY_PHONE' }), 'Verification code sent.'));
  } catch (error) { return handleAuthError(res, error, 'Unable to send a verification code'); }
};

exports.verifyRegisterOtp = async (req, res) => {
  try {
    const phone = normalizeMobile(req.body);
    const name = typeof req.body?.fullName === 'string' ? req.body.fullName.trim() : '';
    const code = typeof req.body?.otp === 'string' ? req.body.otp : '';
    if (name.length < 2 || name.length > 150) throw new AuthError(400, 'Full name must be between 2 and 150 characters');
    if (!new RegExp(`^\\d{${Number(process.env.OTP_LENGTH || 6)}}$`).test(code)) throw new AuthError(400, 'Enter the verification code');
    await otpService.consume({ destination: phone, purpose: 'VERIFY_PHONE', code });
    const nameParts = name.split(/\s+/);
    const firstName = nameParts.shift();
    const lastName = nameParts.join(' ') || null;
    const passwordHash = await hashPassword(randomBytes(32).toString('base64url'));
    const user = await db.sequelize.transaction(async transaction => {
      if (await db.User.findOne({ where: { phone }, transaction, lock: transaction.LOCK.UPDATE })) throw new AuthError(409, 'An account with this mobile number already exists. Please log in.');
      const role = await getCustomerRole(transaction);
      const created = await db.User.create({ username: null, email: null, phone, password_hash: passwordHash,
        first_name: firstName, last_name: lastName, is_active: true }, { transaction });
      await created.setRoles([role], { transaction, through: { assigned_at: new Date(), assigned_by: null } });
      const customer = await db.Customer.findOne({ where: { email }, transaction, lock: transaction.LOCK.UPDATE });
      if (customer) await customer.update({ full_name: name, phone, is_active: true, deleted_at: null }, { transaction });
      else await db.Customer.create({ full_name: name, email, phone, is_active: true }, { transaction });
      return created;
    });
    const registeredCustomer = await db.Customer.findOne({ where: { email } });
    if (registeredCustomer) await customerActivity.recordRegistration(registeredCustomer).catch(error => console.error('Customer registration activity logging failed:', error));
  //   return res.status(201).json({ success: true, message: 'Registration successful', user: publicUser(user) });
  // } catch (error) {
  //   return handleAuthError(res, error, 'Unable to complete registration');
  // } commanded due to the Live Deployment issue 
    await createSession(user, req, res, { authMode: 'customer' });
    const access = await getUserAccess(user.id, false, true);
    return res.status(201).json({ success: true, message: 'Registration successful', user: publicUser(user), ...access, testModeSession: false });
  } catch (error) { return handleAuthError(res, error, 'Unable to complete registration'); }
};

exports.requestLoginOtp = async (req, res) => {
  try {
    const phone = normalizeMobile(req.body);
    const user = await accountLookup(phone);
    const roles = user ? await getAssignedRoles(user.id) : [];
    const isCustomer = roles.some(role => role.name.toLowerCase() === 'customer');
    if (!isCustomer) return res.json(otpResponse({ expiresIn: Number(process.env.OTP_EXPIRY_SECONDS || 300), resendAfter: Number(process.env.OTP_RESEND_COOLDOWN_SECONDS || 60) }));
    return res.json(otpResponse(await otpService.issue({ destination: phone, purpose: 'LOGIN', userId: user.id }), 'Verification code sent.'));
  } catch (error) { return handleAuthError(res, error, 'Unable to send a verification code'); }
};

exports.verifyLoginOtp = async (req, res) => {
  try {
    const phone = normalizeMobile(req.body);
    const code = typeof req.body?.otp === 'string' ? req.body.otp : '';
    if (!new RegExp(`^\\d{${Number(process.env.OTP_LENGTH || 6)}}$`).test(code)) throw new AuthError(400, 'Enter the verification code');
    const record = await otpService.consume({ destination: phone, purpose: 'LOGIN', code });
    const user = await accountLookup(phone);
    const roles = user ? await getAssignedRoles(user.id) : [];
    if (!user || !roles.some(role => role.name.toLowerCase() === 'customer') || String(record.user_id) !== String(user.id)) {
      throw new AuthError(401, 'The verification code is invalid or expired.');
    }
    await user.update({ last_login_at: new Date() });
    await createSession(user, req, res, { authMode: 'customer' });
    const access = await getUserAccess(user.id, false, true);
    return res.json({ success: true, message: 'Login successful', user: publicUser(user), ...access, testModeSession: false });
  } catch (error) { return handleAuthError(res, error, 'Unable to log in'); }
};

exports.resendOtp = async (req, res) => {
  try {
    const phone = normalizeMobile(req.body);
    const purpose = req.body?.purpose === 'register' ? 'VERIFY_PHONE' : req.body?.purpose === 'login' ? 'LOGIN' : null;
    if (!purpose) throw new AuthError(400, 'OTP purpose must be register or login');
    if (purpose === 'VERIFY_PHONE' && await accountLookup(phone)) return res.json(otpResponse({ expiresIn: Number(process.env.OTP_EXPIRY_SECONDS || 300), resendAfter: Number(process.env.OTP_RESEND_COOLDOWN_SECONDS || 60) }));
    const user = purpose === 'LOGIN' ? await accountLookup(phone) : null;
    if (purpose === 'LOGIN' && !user) return res.json(otpResponse({ expiresIn: Number(process.env.OTP_EXPIRY_SECONDS || 300), resendAfter: Number(process.env.OTP_RESEND_COOLDOWN_SECONDS || 60) }));
    const result = await otpService.issue({ destination: phone, purpose, userId: user?.id || null });
    return res.json(otpResponse(result, 'A new verification code has been sent.'));
  } catch (error) { return handleAuthError(res, error, 'Unable to resend the verification code'); }
};

/* ORIGINAL IMPLEMENTATION (Git HEAD), retained as commented source:
exports.getConfig = (req, res) => res.json({
  success: true,
  testModeEnabled: isTestModeEnabled(),
  testLoginAvailable: isTestModeEnabled() && Boolean(process.env.AUTH_TEST_USER_EMAIL)
});
*/
// NEW IMPLEMENTATION: existing config fields stay active and admin test mode is added.
exports.getConfig = (req, res) => res.json({
  success: true,
  testModeEnabled: isTestModeEnabled(),
  testLoginAvailable: isTestModeEnabled() && Boolean(process.env.AUTH_TEST_USER_EMAIL),
  adminTestModeEnabled: isAdminTestModeEnabled()
});

exports.createAdminTestSession = async (req, res) => {
  try {
    if (!isAdminTestModeEnabled()) return res.status(404).json({ success: false, message: 'Not found' });
    const configuredEmail = String(process.env.ADMIN_TEST_USER_EMAIL || '').trim().toLowerCase();
    if (!configuredEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(configuredEmail)) {
      throw new AuthError(503, 'Admin Test Mode requires a valid ADMIN_TEST_USER_EMAIL');
    }
    const user = await db.User.findOne({
      where: { email: configuredEmail, is_active: true, deleted_at: null },
      attributes: ['id', 'username', 'email', 'first_name', 'last_name']
    });
    if (!user) throw new AuthError(503, 'Configured Admin Test Mode account is unavailable');
    const roles = await getAssignedRoles(user.id);
    const roleNames = roles.map(role => role.name.toLowerCase());
    if (!roleNames.some(name => name !== 'customer') || roleNames.includes('customer')) {
      throw new AuthError(503, 'Admin Test Mode account must have active admin roles and no Customer role');
    }
    const permissions = await getEffectivePermissionNames(user.id);
    if (!permissions.length) throw new AuthError(503, 'Admin Test Mode account has no active permissions');
    const issued = await createSession(user, req, res, {
      adminTestMode: true,
      ttlMs: ADMIN_TEST_SESSION_TTL_MS,
      exposeToken: true
    });
    return res.set('Cache-Control', 'no-store').json({
      success: true,
      message: 'Admin test session established',
      user: publicUser(user),
      roles: roles.map(role => role.display_name || role.name),
      permissions,
      adminTestToken: issued.token,
      testModeSession: true,
      expiresAt: issued.session.expires_at
    });
  } catch (error) { return handleAuthError(res, error, 'Unable to establish admin test session'); }
};

exports.register = (req, res) => res.status(410).json({ success: false, message: 'Password registration is no longer available. Register with a mobile OTP.' });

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
    const assignedRoles = await getAssignedRoles(user.id);
    if (assignedRoles.some(role => role.name.toLowerCase() === 'customer')
      && assignedRoles.every(role => role.name.toLowerCase() === 'customer')) {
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

/* ORIGINAL IMPLEMENTATION (Git HEAD), retained as commented source:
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
*/
// NEW IMPLEMENTATION: active logout revokes all sessions and only avoids clearing
// a cookie when the request authenticated with the separate bearer test token.
exports.logout = async (req, res) => {
  try {
    const customer = await customerActivity.findCustomerForUser(req.user);
    if (customer) await customerActivity.endSession(customer, req.authSession);
    await req.authSession.update({ revoked_at: new Date() });
    if (req.authMode !== 'admin-test') clearSessionCookie(res);
    return res.json({ success: true, message: 'Logged out successfully' });
  } catch (error) {
    console.error('Logout failed:', error);
    return res.status(500).json({ success: false, message: 'Unable to log out' });
  }
};

exports.getCurrentUser = async (req, res) => {
  try {
    const access = await getUserAccess(req.user.id, req.authMode === 'test', req.authMode === 'customer');
    return res.json({ success: true, user: publicUser(req.user), ...access, testModeSession: req.authMode === 'test' });
  } catch (error) {
    console.error('Get current user error:', error);
    return res.status(500).json({ success: false, message: 'Failed to retrieve current user' });
  }
};
