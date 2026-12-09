'use strict';

const { addColumnIfMissing, changeColumnIfDefinitionDiffers } = require('../migration-utils');

module.exports = {
  async up(queryInterface, Sequelize) {
    await changeColumnIfDefinitionDiffers(queryInterface, 'deliveries', 'status', {
      type: Sequelize.ENUM('NOT_SCHEDULED', 'SCHEDULED', 'READY_FOR_DISPATCH', 'DISPATCHED', 'IN_TRANSIT', 'OUT_FOR_DELIVERY', 'DELIVERED', 'FAILED'),
      allowNull: false, defaultValue: 'NOT_SCHEDULED'
    }, current => !['READY_FOR_DISPATCH', 'IN_TRANSIT', 'OUT_FOR_DELIVERY'].every(value => String(current.type).includes(value)));
    await addColumnIfMissing(queryInterface, 'deliveries', 'tracking_reference', {
      type: Sequelize.STRING(100), allowNull: true, after: 'carrier_name'
    });
  },

  async down() {
    throw new Error('This schema migration is irreversible in production; status values and columns are not removed.');
  }
};
