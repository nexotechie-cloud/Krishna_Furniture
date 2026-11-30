'use strict';

require('dotenv').config();
const db = require('../models');
const permissionCatalogue = require('../config/permissionCatalogue');

async function bootstrap() {
  const email = String(process.argv[2] || '').trim().toLowerCase();
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error('Usage: node scripts/bootstrap_admin.js <registered-email>');
  }

  await db.sequelize.authenticate();
  await db.sequelize.transaction(async transaction => {
    const user = await db.User.findOne({
      where: { email, is_active: true, deleted_at: null },
      attributes: ['id'], transaction, lock: transaction.LOCK.UPDATE
    });
    if (!user) throw new Error('No active registered account matches that email');

    const [role] = await db.Role.findOrCreate({
      where: { name: 'administrator' },
      defaults: { display_name: 'Administrator', description: 'System administrator', is_system: true, is_active: true },
      transaction
    });
    if (!role.is_active) throw new Error('The administrator role is inactive');
    if (await db.UserRole.count({ where: { role_id: role.id }, transaction }) > 0) {
      throw new Error('Administrator bootstrap has already been used; assign additional roles through the protected Admin UI');
    }

    const names = permissionCatalogue.map(permission => permission.name);
    const permissions = await db.Permission.findAll({ where: { name: names }, attributes: ['id', 'name'], transaction });
    const found = new Set(permissions.map(permission => permission.name));
    const missing = names.filter(name => !found.has(name));
    if (missing.length) throw new Error(`Permission catalogue is incomplete; run npm run permissions:seed first (${missing.length} missing)`);

    await db.RolePermission.bulkCreate(permissions.map(permission => ({ role_id: role.id, permission_id: permission.id })), {
      ignoreDuplicates: true, transaction
    });
    await db.UserRole.create({ user_id: user.id, role_id: role.id, assigned_at: new Date(), assigned_by: null }, { transaction });
  });

  console.log('Initial administrator role was assigned successfully.');
}

bootstrap().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
}).finally(async () => {
  await db.sequelize.close();
});
