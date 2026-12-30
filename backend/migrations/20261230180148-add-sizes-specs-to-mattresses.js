"use strict";
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn("mattresses", "size_ids", { type: Sequelize.JSON, allowNull: true });
    await queryInterface.addColumn("mattresses", "specs", { type: Sequelize.JSON, allowNull: true });
  },
  async down(queryInterface) {
    await queryInterface.removeColumn("mattresses", "specs");
    await queryInterface.removeColumn("mattresses", "size_ids");
  },
};