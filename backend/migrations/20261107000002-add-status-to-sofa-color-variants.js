'use strict';

module.exports = {
  async up(queryInterface) {
    await queryInterface.sequelize.query(
      "ALTER TABLE `sofa_colors` ADD COLUMN `status` ENUM('ACTIVE','DRAFT') NOT NULL DEFAULT 'DRAFT';"
    );
  },

  async down(queryInterface) {
    await queryInterface.sequelize.query(
      'ALTER TABLE `sofa_colors` DROP COLUMN `status`;'
    );
  }
};
