'use strict';

const { addColumnIfMissing } = require('../migration-utils');

module.exports = {
  async up(queryInterface, Sequelize) {
    await addColumnIfMissing(queryInterface, 'sofa_colors', 'status', {
      type: Sequelize.ENUM('ACTIVE', 'DRAFT'), allowNull: false, defaultValue: 'DRAFT'
    });
  },

  async down() {
    throw new Error('This schema migration is irreversible in production; columns are not dropped.');
  }
};
