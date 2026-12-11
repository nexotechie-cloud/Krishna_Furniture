'use strict';

module.exports = {
  async up(queryInterface) {
    await queryInterface.sequelize.query(
      "UPDATE `employee_monthly_salaries` SET `status` = 'PENDING' WHERE `status` IS NULL OR `status` = '';",
    );
  },
  async down() {
    // A legacy blank status is not a meaningful state to restore.
  },
};
