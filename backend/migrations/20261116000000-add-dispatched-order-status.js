'use strict';

const { changeColumnIfDefinitionDiffers } = require('../migration-utils');

module.exports = {
  async up(queryInterface, Sequelize) {
    await changeColumnIfDefinitionDiffers(queryInterface, 'orders', 'order_status', {
      type: Sequelize.ENUM('NEW', 'AWAITING_ADVANCE', 'CONFIRMED', 'IN_PRODUCTION', 'READY_FOR_DISPATCH', 'DISPATCHED', 'DELIVERED', 'CANCELLED'),
      allowNull: false, defaultValue: 'NEW'
    }, current => !String(current.type).includes('DISPATCHED'));
  },

  async down() {
    throw new Error('This schema migration is irreversible in production; enum values are not removed.');
  }
};
