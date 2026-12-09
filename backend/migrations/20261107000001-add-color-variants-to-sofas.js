'use strict';

const { addColumnIfMissing, addIndexIfMissing, addForeignKeyIfMissing } = require('../migration-utils');

module.exports = {
  async up(queryInterface, Sequelize) {
    await addColumnIfMissing(queryInterface, 'sofa_colors', 'price', {
      type: Sequelize.DECIMAL(12, 2), allowNull: false, defaultValue: 0
    });
    await addColumnIfMissing(queryInterface, 'sofa_colors', 'stock_status', {
      type: Sequelize.ENUM('IN_STOCK', 'OUT_OF_STOCK', 'LOW_STOCK'), allowNull: false, defaultValue: 'IN_STOCK'
    });
    await addColumnIfMissing(queryInterface, 'sofa_images', 'color_id', {
      type: Sequelize.BIGINT.UNSIGNED, allowNull: true
    });

    // Resume the backfill after partial DDL runs while preserving nonzero prices.
    await queryInterface.sequelize.query(
      'UPDATE `sofa_colors` AS sc INNER JOIN `sofa_models` AS sm ON sm.`id` = sc.`sofa_model_id` SET sc.`price` = sm.`starting_price` WHERE sc.`price` = 0;'
    );
    await addIndexIfMissing(queryInterface, 'sofa_images', ['color_id'], { name: 'idx_sofa_images_color_id' });
    await addForeignKeyIfMissing(queryInterface, 'sofa_images', 'fk_sofa_images_color_id',
      'ALTER TABLE `sofa_images` ADD CONSTRAINT `fk_sofa_images_color_id` FOREIGN KEY (`color_id`) REFERENCES `colors` (`id`) ON DELETE SET NULL ON UPDATE CASCADE;');
  },

  async down() {
    throw new Error('This schema migration is irreversible in production; columns, indexes, and constraints are not removed.');
  }
};
