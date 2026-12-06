'use strict';

module.exports = {
  async up(queryInterface) {
    await queryInterface.sequelize.query(
      "ALTER TABLE `deliveries` MODIFY `status` ENUM('NOT_SCHEDULED','SCHEDULED','READY_FOR_DISPATCH','DISPATCHED','IN_TRANSIT','OUT_FOR_DELIVERY','DELIVERED','FAILED') NOT NULL DEFAULT 'NOT_SCHEDULED', ADD COLUMN `tracking_reference` VARCHAR(100) NULL AFTER `carrier_name`;"
    );
  },

  async down(queryInterface) {
    await queryInterface.sequelize.query(
      "UPDATE `deliveries` SET `status` = 'SCHEDULED' WHERE `status` IN ('READY_FOR_DISPATCH','IN_TRANSIT','OUT_FOR_DELIVERY');"
    );
    await queryInterface.sequelize.query(
      "ALTER TABLE `deliveries` MODIFY `status` ENUM('NOT_SCHEDULED','SCHEDULED','DISPATCHED','DELIVERED','FAILED') NOT NULL DEFAULT 'NOT_SCHEDULED', DROP COLUMN `tracking_reference`;"
    );
  }
};
