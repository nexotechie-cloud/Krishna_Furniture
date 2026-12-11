'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('employees', 'photo_url', { type: Sequelize.STRING(500), allowNull: true, after: 'phone' });
    await queryInterface.addColumn('employees', 'salary_effective_from', { type: Sequelize.DATEONLY, allowNull: true, after: 'joined_on' });
    await queryInterface.sequelize.query(
      "ALTER TABLE `employees` MODIFY `salary_frequency` ENUM('MONTHLY','YEARLY','DAILY') NOT NULL DEFAULT 'MONTHLY';",
    );
    await queryInterface.sequelize.query(
      "ALTER TABLE `employee_salary_increments` MODIFY `salary_frequency` ENUM('MONTHLY','YEARLY','DAILY') NOT NULL DEFAULT 'MONTHLY';",
    );
  },
  async down(queryInterface) {
    await queryInterface.sequelize.query(
      "UPDATE `employee_salary_increments` SET `salary_frequency` = 'MONTHLY' WHERE `salary_frequency` <> 'MONTHLY';",
    );
    await queryInterface.sequelize.query(
      "UPDATE `employees` SET `salary_frequency` = 'MONTHLY' WHERE `salary_frequency` <> 'MONTHLY';",
    );
    await queryInterface.sequelize.query(
      "ALTER TABLE `employee_salary_increments` MODIFY `salary_frequency` ENUM('MONTHLY') NOT NULL DEFAULT 'MONTHLY';",
    );
    await queryInterface.sequelize.query(
      "ALTER TABLE `employees` MODIFY `salary_frequency` ENUM('MONTHLY') NOT NULL DEFAULT 'MONTHLY';",
    );
    await queryInterface.removeColumn('employees', 'photo_url');
    await queryInterface.removeColumn('employees', 'salary_effective_from');
  },
};
