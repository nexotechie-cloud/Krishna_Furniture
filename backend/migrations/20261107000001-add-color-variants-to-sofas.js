'use strict';

module.exports = {
  async up(queryInterface) {
    await queryInterface.sequelize.query(
      "ALTER TABLE `sofa_colors` ADD COLUMN `price` DECIMAL(12,2) NOT NULL DEFAULT 0, ADD COLUMN `stock_status` ENUM('IN_STOCK','OUT_OF_STOCK','LOW_STOCK') NOT NULL DEFAULT 'IN_STOCK';"
    );
    await queryInterface.sequelize.query(
      'UPDATE `sofa_colors` AS sc INNER JOIN `sofa_models` AS sm ON sm.`id` = sc.`sofa_model_id` SET sc.`price` = sm.`starting_price`;'
    );
    await queryInterface.sequelize.query(
      'ALTER TABLE `sofa_images` ADD COLUMN `color_id` BIGINT UNSIGNED NULL AFTER `sofa_model_id`, ADD INDEX `idx_sofa_images_color_id` (`color_id`), ADD CONSTRAINT `fk_sofa_images_color_id` FOREIGN KEY (`color_id`) REFERENCES `colors` (`id`) ON DELETE SET NULL ON UPDATE CASCADE;'
    );
  },

  async down(queryInterface) {
    await queryInterface.sequelize.query(
      'ALTER TABLE `sofa_images` DROP FOREIGN KEY `fk_sofa_images_color_id`, DROP INDEX `idx_sofa_images_color_id`, DROP COLUMN `color_id`;'
    );
    await queryInterface.sequelize.query(
      'ALTER TABLE `sofa_colors` DROP COLUMN `stock_status`, DROP COLUMN `price`;'
    );
  }
};
