'use strict';

module.exports = {
  async up(queryInterface) {
    // NULL is allowed for accounts that have not supplied a phone number.
    // Resolve any existing duplicate phone values before running this migration.
    await queryInterface.addIndex('users', ['phone'], { name: 'uq_users_phone', unique: true });
  },

  async down(queryInterface) {
    await queryInterface.removeIndex('users', 'uq_users_phone');
  }
};
