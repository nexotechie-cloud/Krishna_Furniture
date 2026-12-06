'use strict';

module.exports = {
  async up(queryInterface) {
    await queryInterface.sequelize.query(
      "ALTER TABLE `orders` MODIFY `order_status` ENUM('NEW','AWAITING_ADVANCE','CONFIRMED','IN_PRODUCTION','READY_FOR_DISPATCH','DISPATCHED','DELIVERED','CANCELLED') NOT NULL DEFAULT 'NEW';"
    );
  },

  async down(queryInterface) {
    await queryInterface.sequelize.query(
      "UPDATE `orders` SET `order_status` = 'READY_FOR_DISPATCH' WHERE `order_status` = 'DISPATCHED';"
    );
    await queryInterface.sequelize.query(
      "ALTER TABLE `orders` MODIFY `order_status` ENUM('NEW','AWAITING_ADVANCE','CONFIRMED','IN_PRODUCTION','READY_FOR_DISPATCH','DELIVERED','CANCELLED') NOT NULL DEFAULT 'NEW';"
    );
  }
};
