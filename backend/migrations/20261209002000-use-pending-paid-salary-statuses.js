'use strict';

module.exports = {
  async up(queryInterface) {
    await queryInterface.sequelize.query(
      "ALTER TABLE `employee_monthly_salaries` MODIFY `status` ENUM('IN_PROGRESS','PENDING_REVIEW','APPROVED','PAID','PENDING') NOT NULL DEFAULT 'PENDING';",
    );
    await queryInterface.sequelize.query(
      "UPDATE `employee_monthly_salaries` SET `status` = 'PENDING' WHERE `status` IN ('IN_PROGRESS','PENDING_REVIEW','APPROVED');",
    );
    await queryInterface.sequelize.query(
      "ALTER TABLE `employee_monthly_salaries` MODIFY `status` ENUM('PENDING','PAID') NOT NULL DEFAULT 'PENDING';",
    );
  },
  async down(queryInterface) {
    await queryInterface.sequelize.query(
      "ALTER TABLE `employee_monthly_salaries` MODIFY `status` ENUM('IN_PROGRESS','PENDING_REVIEW','APPROVED','PAID','PENDING') NOT NULL DEFAULT 'PENDING';",
    );
    await queryInterface.sequelize.query(
      "UPDATE `employee_monthly_salaries` SET `status` = 'APPROVED' WHERE `status` = 'PAID';",
    );
    await queryInterface.sequelize.query(
      "ALTER TABLE `employee_monthly_salaries` MODIFY `status` ENUM('IN_PROGRESS','PENDING_REVIEW','APPROVED','PAID') NOT NULL DEFAULT 'IN_PROGRESS';",
    );
  },
};
