'use strict';

require('dotenv').config();
const { randomUUID } = require('node:crypto');
const db = require('../models');
const app = require('../app');
const { hashPassword } = require('../security/password');

const runId = randomUUID().replace(/-/g, '').slice(0, 14);
const rolePrefix = `codex-role-${runId}`;
const permissionPrefix = `codex-role-perm-${runId}`;
const adminEmail = `codex-${runId}@example.invalid`;
const adminPassword = 'TemporaryRoleTest123';
const origin = process.env.FRONTEND_ORIGIN || 'http://localhost:5173';
const createdRoleIds = [];
const createdPermissionIds = [];
const createdUserIds = [];
let cookie = '';
let passed = 0;
let failed = 0;

function check(name, condition, extra) {
  if (condition) { passed += 1; console.log(`PASS | ${name}`); }
  else { failed += 1; console.log(`FAIL | ${name}${extra ? ` | ${extra}` : ''}`); }
}

const request = async (method, path, body) => {
  const headers = { Origin: origin };
  if (!['GET', 'HEAD', 'OPTIONS'].includes(method)) headers['X-CSRF-Protection'] = '1';
  if (cookie) headers.Cookie = cookie;
  const options = { method, headers };
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    options.body = JSON.stringify(body);
  }
  const response = await fetch(`${global.__BASE__}${path}`, options);
  let data = null;
  try { data = await response.json(); } catch { /* status is sufficient */ }
  const setCookie = response.headers.get('set-cookie');
  if (setCookie) cookie = setCookie.split(';')[0];
  return { status: response.status, data };
};

async function setupAdminSession() {
  const adminRole = await db.Role.create({ name: `${rolePrefix}-admin`, display_name: 'Temporary Role API Test Admin', is_active: true });
  createdRoleIds.push(adminRole.id);
  const requiredNames = ['pages.roles', 'pages.roles.create', 'pages.roles.edit', 'pages.roles.delete'];
  const permissions = [];
  for (const name of requiredNames) {
    let permission = await db.Permission.findOne({ where: { name } });
    if (!permission) {
      permission = await db.Permission.create({ name, display_name: name, module: 'Role API Test' });
      createdPermissionIds.push(permission.id);
    }
    permissions.push(permission);
  }
  await db.RolePermission.bulkCreate(permissions.map(permission => ({ role_id: adminRole.id, permission_id: permission.id })));
  const admin = await db.User.create({
    username: `codex_${runId}`, email: adminEmail, password_hash: await hashPassword(adminPassword),
    first_name: 'Temporary', last_name: 'Role Test', is_active: true
  });
  createdUserIds.push(admin.id);
  await admin.setRoles([adminRole]);
  const login = await request('POST', '/auth/login', { email: adminEmail, password: adminPassword });
  if (login.status !== 200 || !cookie) throw new Error(`Temporary test admin login failed (${login.status})`);
}

async function cleanup() {
  if (createdUserIds.length) {
    await db.UserSession.destroy({ where: { user_id: createdUserIds } });
    await db.UserPermission.destroy({ where: { user_id: createdUserIds } });
    await db.UserRole.destroy({ where: { user_id: createdUserIds } });
    await db.User.destroy({ where: { id: createdUserIds }, force: true });
  }
  if (createdRoleIds.length) {
    await db.RolePermission.destroy({ where: { role_id: createdRoleIds } });
    await db.Role.destroy({ where: { id: createdRoleIds }, force: true });
  }
  if (createdPermissionIds.length) await db.Permission.destroy({ where: { id: createdPermissionIds } });
}

(async () => {
  let server;
  try {
    await db.sequelize.authenticate();
    server = app.listen(0);
    await new Promise(resolve => server.once('listening', resolve));
    global.__BASE__ = `http://127.0.0.1:${server.address().port}/api`;
    await setupAdminSession();

    let response = await request('GET', '/roles');
    check('GET list returns success', response.status === 200 && response.data.success === true && Array.isArray(response.data.data));
    const initialCount = response.data.data.length;
    const customName = `${rolePrefix}-custom`;
    const systemName = `${rolePrefix}-system`;
    const referencedName = `${rolePrefix}-referenced`;

    response = await request('POST', '/roles', { name: `  ${customName}  `, display_name: '  Test Custom Role  ', description: '  A test role  ', is_system: false });
    check('POST create trims + 201', response.status === 201 && response.data.success === true && response.data.data.name === customName && response.data.data.display_name === 'Test Custom Role' && response.data.data.is_system === false);
    const customId = response.data.data.id;
    if (customId) createdRoleIds.push(customId);

    response = await request('POST', '/roles', { name: systemName, display_name: 'Test System Role', description: 'System', is_system: true });
    check('POST create system role', response.status === 201 && response.data.success === true && response.data.data.is_system === true);
    const systemId = response.data.data.id;
    if (systemId) createdRoleIds.push(systemId);

    response = await request('POST', '/roles', { name: customName, display_name: 'Duplicate', description: '' });
    check('POST duplicate name -> 409', response.status === 409 && response.data.success === false && /already exists/i.test(response.data.message));
    response = await request('POST', '/roles', { name: '', display_name: 'X' });
    check('POST empty name -> 400', response.status === 400 && response.data.success === false && /name is required/i.test(response.data.message));
    response = await request('POST', '/roles', { name: 'x', display_name: '   ' });
    check('POST whitespace display name -> 400', response.status === 400 && response.data.success === false);
    response = await request('POST', '/roles', { name: 'a'.repeat(101), display_name: 'Long' });
    check('POST name > 100 -> 400', response.status === 400 && response.data.success === false);

    response = await request('GET', `/roles/${customId}`);
    check('GET by id -> 200', response.status === 200 && String(response.data.data.id) === String(customId));
    response = await request('GET', '/roles/not-a-number');
    check('GET invalid id -> 400', response.status === 400);
    response = await request('GET', '/roles/99999999');
    check('GET missing -> 404', response.status === 404);

    response = await request('PUT', `/roles/${customId}`, { display_name: '  Updated Custom  ', description: 'Updated desc', name: customName });
    check('PUT update -> 200 + trimmed', response.status === 200 && response.data.data.display_name === 'Updated Custom' && response.data.data.description === 'Updated desc');
    response = await request('PUT', `/roles/${customId}`, { name: systemName });
    check('PUT duplicate name -> 409', response.status === 409 && response.data.success === false);
    response = await request('PUT', `/roles/${customId}`, { name: '  ' });
    check('PUT empty name -> 400', response.status === 400);
    response = await request('PUT', '/roles/not-a-number', { name: 'x' });
    check('PUT invalid id -> 400', response.status === 400);
    response = await request('PUT', '/roles/99999999', { name: 'x' });
    check('PUT missing -> 404', response.status === 404);
    response = await request('PUT', `/roles/${systemId}`, { is_system: false });
    check('PUT system role stays protected', response.status === 200 && response.data.data.is_system === true);

    response = await request('DELETE', `/roles/${customId}`);
    check('DELETE custom role -> 200', response.status === 200 && response.data.success === true);
    response = await request('DELETE', `/roles/${systemId}`);
    check('DELETE system role -> 400', response.status === 400 && response.data.success === false && /System roles cannot be deleted/i.test(response.data.message));
    response = await request('DELETE', '/roles/not-a-number');
    check('DELETE invalid id -> 400', response.status === 400);
    response = await request('DELETE', '/roles/99999999');
    check('DELETE missing -> 404', response.status === 404);

    response = await request('POST', '/roles', { name: referencedName, display_name: 'Referenced', is_system: false });
    const refId = response.data.data.id;
    if (refId) createdRoleIds.push(refId);
    const permissionName = `${permissionPrefix}-1`;
    const permission = await db.Permission.create({ name: permissionName, display_name: 'Test Permission 1', description: 'test' });
    createdPermissionIds.push(permission.id);
    await db.RolePermission.create({ role_id: refId, permission_id: permission.id });
    response = await request('DELETE', `/roles/${refId}`);
    check('DELETE referenced role -> 400', response.status === 400 && response.data.success === false && /permissions assigned/i.test(response.data.message));
    await db.RolePermission.destroy({ where: { role_id: refId, permission_id: permission.id } });
    response = await request('DELETE', `/roles/${refId}`);
    check('DELETE after detach -> 200', response.status === 200);

    response = await request('GET', '/roles');
    const remaining = response.data.data.filter(role => role.name === systemName);
    check('GET list reflects API deletions', response.status === 200 && response.data.data.length === initialCount + 1 && remaining.length === 1);
    const health = await fetch(`http://127.0.0.1:${server.address().port}/api/health`);
    check('Health endpoint ok', health.ok);
  } catch (error) {
    failed += 1;
    console.error('FATAL TEST ERROR:', error.message);
  } finally {
    try { await cleanup(); } catch (error) { failed += 1; console.error('CLEANUP ERROR:', error.message); }
    if (server) await new Promise(resolve => server.close(resolve));
    await db.sequelize.close();
    console.log(`\n==== ${passed} passed, ${failed} failed ====`);
    process.exitCode = failed > 0 ? 1 : 0;
  }
})();
