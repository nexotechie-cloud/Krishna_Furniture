'use strict';

require('dotenv').config();
const originalTestMode = process.env.AUTH_TEST_MODE;
const originalTestEmail = process.env.AUTH_TEST_USER_EMAIL;
process.env.AUTH_TEST_MODE = 'false';
delete process.env.AUTH_TEST_USER_EMAIL;
const { randomUUID } = require('node:crypto');
const db = require('../models');
const { hashPassword } = require('../security/password');

const runId = randomUUID().replace(/-/g, '').slice(0, 16);
const normalEmail = `codex-${runId}-normal@example.invalid`;
const testEmail = `codex-${runId}-test@example.invalid`;
const legacyEmail = `codex-${runId}-legacy@example.invalid`;
const adminRoleName = `codex-auth-test-${runId}`;
const origin = process.env.FRONTEND_ORIGIN || 'http://localhost:5173';
const createdPermissionIds = [];
let testUserIds = [];
let adminRoleId;
let lowPrivilegeRoleId;
let server;
let app;
let base;
let passed = 0;
let failed = 0;

function check(name, condition, details = '') {
  if (condition) {
    passed += 1;
    console.log(`PASS | ${name}`);
  } else {
    failed += 1;
    console.log(`FAIL | ${name}${details ? ` | ${details}` : ''}`);
  }
}

async function request(method, path, { body, cookie, headers = {} } = {}) {
  const requestHeaders = { Origin: origin };
  if (!['GET', 'HEAD', 'OPTIONS'].includes(method)) requestHeaders['X-CSRF-Protection'] = '1';
  Object.assign(requestHeaders, headers);
  if (body !== undefined) {
    requestHeaders['Content-Type'] = 'application/json';
  }
  if (cookie) requestHeaders.Cookie = cookie;
  const response = await fetch(`${base}${path}`, {
    method,
    headers: requestHeaders,
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  let data = null;
  try { data = await response.json(); } catch { /* preserve status */ }
  return { status: response.status, data, cookie: response.headers.get('set-cookie')?.split(';')[0] || cookie || '' };
}

async function createRolePermission(roleId, name) {
  let permission = await db.Permission.findOne({ where: { name } });
  if (!permission) {
    permission = await db.Permission.create({ name, display_name: name, module: 'Security Test' });
    createdPermissionIds.push(permission.id);
  }
  await db.RolePermission.findOrCreate({ where: { role_id: roleId, permission_id: permission.id }, defaults: {} });
}

async function cleanup() {
  if (testUserIds.length) {
    await db.UserSession.destroy({ where: { user_id: testUserIds } });
    await db.UserPermission.destroy({ where: { user_id: testUserIds } });
    await db.UserRole.destroy({ where: { user_id: testUserIds } });
    await db.User.destroy({ where: { id: testUserIds }, force: true });
  }
  const temporaryRoleIds = [adminRoleId, lowPrivilegeRoleId].filter(Boolean);
  if (temporaryRoleIds.length) {
    await db.RolePermission.destroy({ where: { role_id: temporaryRoleIds } });
    await db.Role.destroy({ where: { id: temporaryRoleIds }, force: true });
  }
  if (createdPermissionIds.length) await db.Permission.destroy({ where: { id: createdPermissionIds } });
}

async function run() {
  await db.sequelize.authenticate();
  app = require('../app');
  server = app.listen(0);
  await new Promise(resolve => server.once('listening', resolve));
  base = `http://127.0.0.1:${server.address().port}/api`;

  let response = await request('GET', '/auth/config');
  check('Test Mode starts disabled from the backend environment', response.status === 200 && response.data.testModeEnabled === (process.env.AUTH_TEST_MODE === 'true'));
  response = await request('GET', '/users');
  check('User Master API is available without a session in UI development mode', response.status === 200);
  response = await request('GET', '/roles');
  check('Role Master API is available without a session in UI development mode', response.status === 200);
  response = await request('GET', '/auth/me');
  check('Unauthenticated profile lookup returns the expected signed-out status', response.status === 401);
  response = await request('POST', '/auth/login', { body: {} });
  check('Login without credentials is rejected in normal mode', response.status === 400 || response.status === 401);
  response = await request('POST', '/auth/login', { body: { testMode: true } });
  check('Test login is rejected while backend Test Mode is off', response.status === 401);
  response = await request('POST', '/auth/register', { body: { fullName: 'Weak Password', email: normalEmail, password: 'short1' } });
  check('Weak registration password is rejected', response.status === 400);
  response = await request('POST', '/auth/register', { body: { fullName: 'Injected Admin', email: normalEmail, password: 'StrongPassword123', role: 'administrator', is_admin: true } });
  check('Admin role and mass-assignment fields are rejected at registration', response.status === 400);
  response = await request('POST', '/auth/register', { body: { fullName: 'SQL Injection', email: "' OR 1=1 --", password: 'StrongPassword123' } });
  check('SQL-like email input is rejected', response.status === 400);
  response = await request('POST', '/auth/login', { body: { email: "' OR 1=1 --", password: 'StrongPassword123' } });
  check('SQL-like login input cannot authenticate', response.status === 401);

  const registration = await request('POST', '/auth/register', { body: { fullName: 'Codex Security Customer', email: normalEmail, password: 'StrongPassword123' } });
  check('Valid registration succeeds', registration.status === 201 && registration.data.success === true);
  check('Registration creates an account without logging the new user in', !registration.cookie);
  const normalUserId = registration.data.user?.id;
  if (normalUserId) testUserIds.push(normalUserId);
  check('Registration returns no password hash', !JSON.stringify(registration.data).includes('password_hash'));
  const storedNormal = normalUserId ? await db.User.findByPk(normalUserId) : null;
  check('Registered password is stored as a salted scrypt hash', Boolean(storedNormal?.password_hash.startsWith('scrypt$') && storedNormal.password_hash !== 'StrongPassword123'));
  const normalRoles = normalUserId ? await db.UserRole.findAll({ where: { user_id: normalUserId }, include: [{ model: db.Role, as: 'RoleId', attributes: ['name'] }] }) : [];
  check('Registration assigns the Customer role', normalRoles.some(row => row.RoleId?.name.toLowerCase() === 'customer'));

  const customerLogin = await request('POST', '/auth/login', { body: { email: normalEmail, password: 'StrongPassword123' } });
  check('Newly registered customer can log in with email and password', customerLogin.status === 200 && customerLogin.data.success === true);
  const normalCookie = customerLogin.cookie;
  const customerProfile = await request('GET', '/auth/me', { cookie: customerLogin.cookie });
  check('Customer login establishes a session accepted by the profile endpoint', customerProfile.status === 200 && customerProfile.data.user?.email === normalEmail);

  response = await request('POST', '/auth/register', { body: { fullName: 'Duplicate Customer', email: normalEmail.toUpperCase(), password: 'StrongPassword123' } });
  check('Duplicate email registration is rejected', response.status === 409);
  response = await request('POST', '/auth/login', { body: { email: normalEmail, password: 'WrongPassword123' } });
  check('Incorrect password is rejected', response.status === 401);

  response = await request('GET', '/users', { cookie: normalCookie });
  check('Customer session can use the public User Master API', response.status === 200, `${response.status} ${JSON.stringify(response.data)}`);
  response = await request('GET', '/roles', { cookie: normalCookie });
  check('Customer session can use the public Role Master API', response.status === 200, `${response.status} ${JSON.stringify(response.data)}`);
  response = await request('GET', '/roles?role=administrator', { cookie: normalCookie });
  check('Master API availability does not depend on client role values', response.status === 200);
  response = await request('GET', '/auth/me', { cookie: normalCookie });
  check('Authenticated profile returns no password data', response.status === 200 && !JSON.stringify(response.data).includes('password_hash'));

  const legacyUser = await db.User.create({
    username: `codex_${runId}_legacy`, email: legacyEmail, password_hash: 'Legacy7',
    first_name: 'Legacy', last_name: 'Account', is_active: true
  });
  testUserIds.push(legacyUser.id);
  const legacyLogin = await request('POST', '/auth/login', { body: { email: legacyEmail, password: 'Legacy7' } });
  const migratedLegacy = await db.User.findByPk(legacyUser.id);
  check('Legacy plaintext account is upgraded to scrypt on successful login', legacyLogin.status === 200 && migratedLegacy.password_hash.startsWith('scrypt$') && migratedLegacy.password_hash !== 'Legacy7');

  const permissions = await db.Permission.findAll({ where: { name: ['dashboard.view', 'pages.users', 'pages.roles'] }, attributes: ['id', 'name'] });
  const permissionNames = new Set(permissions.map(permission => permission.name));
  if (permissions.length === 3) {
    const role = await db.Role.create({ name: adminRoleName, display_name: 'Temporary Security Test Admin', is_system: false, is_active: true });
    adminRoleId = role.id;
    await db.RolePermission.bulkCreate(permissions.map(permission => ({ role_id: role.id, permission_id: permission.id })));
    const user = await db.User.findByPk(normalUserId);
    await user.setRoles([role]);
    const noCookieAdmin = await request('GET', '/users');
    check('User Master API remains available without a cookie', noCookieAdmin.status === 200);
    const login = await request('POST', '/auth/login', { body: { email: normalEmail, password: 'StrongPassword123' } });
    const adminCookie = login.cookie;
    const usersAccess = await request('GET', '/users', { cookie: adminCookie });
    const rolesAccess = await request('GET', '/roles', { cookie: adminCookie });
    check('Role-assigned administrator can access permitted User API', usersAccess.status === 200, `${usersAccess.status} ${JSON.stringify(usersAccess.data)}`);
    check('Role-assigned administrator can access permitted Role API', rolesAccess.status === 200, `${rolesAccess.status} ${JSON.stringify(rolesAccess.data)}`);

    const limitedNames = ['pages.users', 'pages.users.create', 'pages.users.edit'];
    const limitedPermissions = await db.Permission.findAll({ where: { name: limitedNames }, attributes: ['id', 'name'] });
    if (limitedPermissions.length === limitedNames.length) {
      const limitedRole = await db.Role.create({ name: `codex-limited-${runId}`, display_name: 'Temporary Limited User Manager', is_active: true });
      lowPrivilegeRoleId = limitedRole.id;
      await db.RolePermission.bulkCreate(limitedPermissions.map(permission => ({ role_id: limitedRole.id, permission_id: permission.id })));
      const lowUser = await db.User.create({
        username: `codex_${runId}_limited`, email: `codex-${runId}-limited@example.invalid`,
        password_hash: await hashPassword('LimitedUser123'), first_name: 'Limited', last_name: 'Operator', is_active: true
      });
      testUserIds.push(lowUser.id);
      await lowUser.setRoles([limitedRole]);
      const lowLogin = await request('POST', '/auth/login', { body: { email: lowUser.email, password: 'LimitedUser123' } });
      const assignRoleAttempt = await request('POST', '/users', {
        cookie: lowLogin.cookie,
        body: { username: `codex_child_${runId}`, email: `codex-${runId}-child@example.invalid`, password: 'ChildAccount123', first_name: 'Child', role_ids: [adminRoleId] }
      });
      check('Public User Master can create a user with a selected role', assignRoleAttempt.status === 201);
      if (assignRoleAttempt.data?.data?.id) testUserIds.push(assignRoleAttempt.data.data.id);
      const editRoleAttempt = await request('PUT', `/users/${normalUserId}/roles`, { cookie: lowLogin.cookie, body: { role_ids: [adminRoleId] } });
      check('Public User Master can update role assignments', editRoleAttempt.status === 200);
    } else {
      check('Limited role test has required permission catalogue entries', false);
    }

    const badCsrf = await request('POST', '/auth/logout', { cookie: adminCookie, headers: { 'X-CSRF-Protection': 'wrong' } });
    check('State-changing cookie request without valid CSRF header is blocked', badCsrf.status === 403);
    const logout = await request('POST', '/auth/logout', { cookie: adminCookie });
    check('Logout succeeds and revokes the database session', logout.status === 200, `${logout.status} ${JSON.stringify(logout.data)}`);
    response = await request('GET', '/users', { cookie: adminCookie });
  check('User Master remains available after logout in UI development mode', response.status === 200);
  } else {
    check('Admin authorization setup has required catalogue permissions', false, JSON.stringify([...permissionNames]));
  }

  const testRegistration = await request('POST', '/auth/register', { body: { fullName: 'Codex Test Mode Customer', email: testEmail, password: 'TestModePassword123' } });
  check('Temporary Test Mode identity can be registered', testRegistration.status === 201);
  const testUserId = testRegistration.data.user?.id;
  if (testUserId) testUserIds.push(testUserId);

  const previousTestMode = process.env.AUTH_TEST_MODE;
  const previousTestEmail = process.env.AUTH_TEST_USER_EMAIL;
  process.env.AUTH_TEST_MODE = 'true';
  process.env.AUTH_TEST_USER_EMAIL = testEmail;
  response = await request('GET', '/auth/config');
  check('Test Mode ON is reflected from backend configuration', response.status === 200 && response.data.testModeEnabled === true && response.data.testLoginAvailable === true);
  const testLogin = await request('POST', '/auth/login', { body: { testMode: true } });
  const testCookie = testLogin.cookie;
  check('Credential-free Test Mode login uses the configured backend identity', testLogin.status === 200 && testLogin.data.testModeSession === true && testLogin.data.user?.email === testEmail);
  response = await request('GET', '/users', { cookie: testCookie });
  check('User Master API availability is independent of Test Mode identity', response.status === 200, `${response.status} ${JSON.stringify(response.data)}`);
  response = await request('GET', '/auth/me', { cookie: testCookie });
  check('Test Mode session is marked and excludes admin permissions', response.status === 200 && response.data.testModeSession === true && !(response.data.permissions || []).some(permission => permission.startsWith('pages.') || permission.startsWith('dashboard.')));

  const maliciousOrigin = await request('POST', '/auth/login', { body: { email: testEmail, password: 'TestModePassword123' }, headers: { Origin: 'https://attacker.invalid' } });
  check('Untrusted browser origin is rejected', maliciousOrigin.status === 403);
  if (testLogin.data.user?.id) {
    await db.UserSession.update({ expires_at: new Date(Date.now() - 1000) }, { where: { user_id: testLogin.data.user.id, revoked_at: null } });
    response = await request('GET', '/auth/me', { cookie: testCookie });
    check('Expired session is rejected', response.status === 401);
  }

  const priorNodeEnv = process.env.NODE_ENV;
  process.env.NODE_ENV = 'test';
  response = await request('GET', '/auth/config');
  check('Test Mode remains disabled outside local development', response.status === 200 && response.data.testModeEnabled === false);
  process.env.NODE_ENV = 'production';
  response = await request('GET', '/auth/config');
  check('Production forcibly disables Test Mode', response.status === 200 && response.data.testModeEnabled === false);
  if (priorNodeEnv === undefined) delete process.env.NODE_ENV; else process.env.NODE_ENV = priorNodeEnv;
  if (previousTestMode === undefined) delete process.env.AUTH_TEST_MODE; else process.env.AUTH_TEST_MODE = previousTestMode;
  if (previousTestEmail === undefined) delete process.env.AUTH_TEST_USER_EMAIL; else process.env.AUTH_TEST_USER_EMAIL = previousTestEmail;
}

(async () => {
  try {
    await run();
  } catch (error) {
    failed += 1;
    console.error('FAIL | Security test run aborted:', error.message);
  } finally {
    try { await cleanup(); } catch (error) { failed += 1; console.error('FAIL | Cleanup:', error.message); }
    try {
      const temporaryUsers = testUserIds.length ? await db.User.count({ where: { id: testUserIds } }) : 0;
      const temporaryRoles = [adminRoleId, lowPrivilegeRoleId].filter(Boolean).length
        ? await db.Role.count({ where: { id: [adminRoleId, lowPrivilegeRoleId].filter(Boolean) } }) : 0;
      const temporaryPermissions = createdPermissionIds.length ? await db.Permission.count({ where: { id: createdPermissionIds } }) : 0;
      check('Temporary security-test rows are removed', temporaryUsers === 0 && temporaryRoles === 0 && temporaryPermissions === 0);
    } catch (error) { failed += 1; console.error('FAIL | Cleanup verification:', error.message); }
    if (server) await new Promise(resolve => server.close(resolve));
    await db.sequelize.close();
    if (originalTestMode === undefined) delete process.env.AUTH_TEST_MODE; else process.env.AUTH_TEST_MODE = originalTestMode;
    if (originalTestEmail === undefined) delete process.env.AUTH_TEST_USER_EMAIL; else process.env.AUTH_TEST_USER_EMAIL = originalTestEmail;
    console.log(`\n==== ${passed} passed, ${failed} failed ====`);
    process.exitCode = failed > 0 ? 1 : 0;
  }
})();
