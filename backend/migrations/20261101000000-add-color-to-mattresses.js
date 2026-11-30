"use strict";

module.exports = {
  async up(queryInterface) {
    await queryInterface.sequelize.query(
      "ALTER TABLE `mattresses` ADD COLUMN `color_id` BIGINT UNSIGNED NULL AFTER `variant_id`;",
    );
    await queryInterface.sequelize.query(
      "ALTER TABLE `mattresses` ADD CONSTRAINT `fk_mattresses_color_id` FOREIGN KEY (`color_id`) REFERENCES `colors` (`id`) ON DELETE SET NULL ON UPDATE CASCADE;",
    );
  },
  async down(queryInterface) {
    await queryInterface.sequelize.query(
      "ALTER TABLE `mattresses` DROP FOREIGN KEY `fk_mattresses_color_id`;",
    );
    await queryInterface.sequelize.query(
      "ALTER TABLE `mattresses` DROP COLUMN `color_id`;",
    );
  },
};
