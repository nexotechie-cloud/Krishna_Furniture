'use strict';

const { changeColumnIfDefinitionDiffers } = require('../migration-utils');

module.exports = {
  async up(queryInterface, Sequelize) {
    await changeColumnIfDefinitionDiffers(queryInterface, 'sofa_models', 'sofa_type', {
      type: Sequelize.ENUM('2_SEATER', '3_SEATER', '5_SEATER', 'L_SHAPE', 'CHAISE'), allowNull: false
    }, current => !String(current.type).includes('5_SEATER'));
  },

  async down() {
    throw new Error('This schema migration is irreversible in production; enum values are not removed.');
  }
};
