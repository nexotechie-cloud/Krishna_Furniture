"use strict";

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn("mattresses", "images", {
      type: Sequelize.JSON,
      allowNull: true,
    });
    await queryInterface.addColumn("mattresses", "color_variants", {
      type: Sequelize.JSON,
      allowNull: true,
    });
  },

  async down(queryInterface) {
    await queryInterface.removeColumn("mattresses", "color_variants");
    await queryInterface.removeColumn("mattresses", "images");
  },
};