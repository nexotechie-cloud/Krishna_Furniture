'use strict';

module.exports = {
  async up(queryInterface) {
    await queryInterface.sequelize.query(
      "ALTER TABLE `sofa_models` MODIFY `sofa_type` ENUM('2_SEATER','3_SEATER','5_SEATER','L_SHAPE','CHAISE') NOT NULL;"
    );
  },

  async down(queryInterface) {
    await queryInterface.sequelize.query(
      "UPDATE `sofa_models` SET `sofa_type` = '3_SEATER' WHERE `sofa_type` = '5_SEATER';"
    );
    await queryInterface.sequelize.query(
      "ALTER TABLE `sofa_models` MODIFY `sofa_type` ENUM('2_SEATER','3_SEATER','L_SHAPE','CHAISE') NOT NULL;"
    );
  }
};
