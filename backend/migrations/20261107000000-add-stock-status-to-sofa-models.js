'use strict';

const { addColumnIfMissing, requireTable } = require('../migration-utils');

module.exports = {
  async up(queryInterface, Sequelize) {
    await requireTable(queryInterface, 'sofa_models');
    await addColumnIfMissing(queryInterface, 'sofa_models', 'stock_status', {
      type: Sequelize.ENUM('IN_STOCK', 'OUT_OF_STOCK', 'LOW_STOCK'),
      allowNull: false,
      defaultValue: 'IN_STOCK'
    });
  },

  async down() {
    throw new Error('This schema migration is irreversible in production; columns are not dropped.');
  }
};
