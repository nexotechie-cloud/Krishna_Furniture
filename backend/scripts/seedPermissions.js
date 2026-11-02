'use strict';

require('dotenv').config();
const db = require('../models');
const permissionCatalogue = require('../config/permissionCatalogue');

async function seedPermissions() {
  await db.sequelize.authenticate();
  await db.sequelize.transaction(async transaction => {
    for (const permission of permissionCatalogue) {
      await db.Permission.findOrCreate({
        where: { name: permission.name },
        defaults: permission,
        transaction
      });
    }
  });
  console.log(`Permission catalogue synchronized (${permissionCatalogue.length} known keys).`);
}

seedPermissions()
  .catch(error => {
    console.error('Failed to seed permissions:', error);
    process.exitCode = 1;
  })
  .finally(async () => db.sequelize.close());
