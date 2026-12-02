'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.changeColumn('reviews', 'customer_id', {
      type: Sequelize.BIGINT.UNSIGNED,
      allowNull: true,
    });
    await queryInterface.addColumn('reviews', 'author_type', {
      type: Sequelize.ENUM('CUSTOMER', 'ADMIN'),
      allowNull: false,
      defaultValue: 'CUSTOMER',
      after: 'customer_id',
    });
    await queryInterface.addColumn('reviews', 'display_name', {
      type: Sequelize.STRING(80),
      allowNull: true,
      after: 'author_type',
    });
    await queryInterface.sequelize.query("UPDATE `reviews` SET `status` = 'PUBLISHED' WHERE `status` = 'PENDING'");
    await queryInterface.changeColumn('reviews', 'status', {
      type: Sequelize.ENUM('PENDING', 'PUBLISHED', 'HIDDEN'),
      allowNull: false,
      defaultValue: 'PUBLISHED',
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.sequelize.query("DELETE FROM `reviews` WHERE `author_type` = 'ADMIN'");
    await queryInterface.changeColumn('reviews', 'status', {
      type: Sequelize.ENUM('PENDING', 'PUBLISHED', 'HIDDEN'),
      allowNull: false,
      defaultValue: 'PENDING',
    });
    await queryInterface.removeColumn('reviews', 'display_name');
    await queryInterface.removeColumn('reviews', 'author_type');
    await queryInterface.changeColumn('reviews', 'customer_id', {
      type: Sequelize.BIGINT.UNSIGNED,
      allowNull: false,
    });
  },
};
