'use strict';

const { changeColumnIfDefinitionDiffers } = require('../migration-utils');

module.exports = {
  async up(queryInterface, Sequelize) {
    await changeColumnIfDefinitionDiffers(queryInterface, 'files', 'uploaded_by', {
      type: Sequelize.BIGINT.UNSIGNED, allowNull: true
    }, current => current.allowNull !== true);
  },

  async down() {
    throw new Error('This schema migration is irreversible in production; null uploader values and existing data are preserved.');
  }
};
