'use strict';

module.exports = {
  async up(queryInterface) {
    await queryInterface.sequelize.query(
      "ALTER TABLE `sofa_models` ADD COLUMN `stock_status` ENUM('IN_STOCK','OUT_OF_STOCK','LOW_STOCK') NOT NULL DEFAULT 'IN_STOCK' AFTER `starting_price`;"
    );
  },

  async down(queryInterface) {
    await queryInterface.sequelize.query(
      'ALTER TABLE `sofa_models` DROP COLUMN `stock_status`;'
    );
  }
};
