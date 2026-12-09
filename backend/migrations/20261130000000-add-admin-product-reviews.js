'use strict';

const { addColumnIfMissing, changeColumnIfDefinitionDiffers } = require('../migration-utils');

module.exports = {
  async up(queryInterface, Sequelize) {
    await changeColumnIfDefinitionDiffers(queryInterface, 'reviews', 'customer_id', {
      type: Sequelize.BIGINT.UNSIGNED,
      allowNull: true,
    }, current => current.allowNull !== true);
    await addColumnIfMissing(queryInterface, 'reviews', 'author_type', {
      type: Sequelize.ENUM('CUSTOMER', 'ADMIN'),
      allowNull: false,
      defaultValue: 'CUSTOMER',
      after: 'customer_id',
    });
    await addColumnIfMissing(queryInterface, 'reviews', 'display_name', {
      type: Sequelize.STRING(80),
      allowNull: true,
      after: 'author_type',
    });
    await queryInterface.sequelize.query("UPDATE `reviews` SET `status` = 'PUBLISHED' WHERE `status` = 'PENDING'");
    await changeColumnIfDefinitionDiffers(queryInterface, 'reviews', 'status', {
      type: Sequelize.ENUM('PENDING', 'PUBLISHED', 'HIDDEN'),
      allowNull: false,
      defaultValue: 'PUBLISHED',
    }, current => !String(current.type).includes('PUBLISHED') || current.defaultValue !== 'PUBLISHED');
  },

  async down() {
    throw new Error('This review schema migration is irreversible in production; review data and columns are not deleted.');
  },
};
