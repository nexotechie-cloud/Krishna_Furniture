'use strict';

const { addIndexIfMissing } = require('../migration-utils');

module.exports = {
  async up(queryInterface) {
    // NULL is allowed for accounts that have not supplied a phone number.
    // Resolve any existing duplicate phone values before running this migration.
    await addIndexIfMissing(queryInterface, 'users', ['phone'], { name: 'uq_users_phone', unique: true });
  },

  async down() {
    throw new Error('This schema migration is irreversible in production; indexes are not removed.');
  }
};
