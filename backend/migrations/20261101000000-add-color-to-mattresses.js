'use strict';

const { addColumnIfMissing, addForeignKeyIfMissing } = require('../migration-utils');

module.exports = {
  async up(queryInterface, Sequelize) {
    await addColumnIfMissing(queryInterface, 'mattresses', 'color_id', {
      type: Sequelize.BIGINT.UNSIGNED, allowNull: true
    });
    await addForeignKeyIfMissing(queryInterface, 'mattresses', 'fk_mattresses_color_id',
      'ALTER TABLE `mattresses` ADD CONSTRAINT `fk_mattresses_color_id` FOREIGN KEY (`color_id`) REFERENCES `colors` (`id`) ON DELETE SET NULL ON UPDATE CASCADE;');
  },

  async down() {
    throw new Error('This schema migration is irreversible in production; columns and constraints are not removed.');
  }
};
