"use strict";

module.exports = {
  async up(queryInterface) {
    await queryInterface.sequelize.query(
      "ALTER TABLE `sofa_models` ADD COLUMN `variant_id` BIGINT UNSIGNED NULL AFTER `sofa_type`;",
    );
    await queryInterface.sequelize.query(
      "ALTER TABLE `sofa_models` ADD CONSTRAINT `fk_sofa_models_variant_id` FOREIGN KEY (`variant_id`) REFERENCES `variants` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE;",
    );
    await queryInterface.sequelize.query(
      "UPDATE `sofa_models` AS `sm` INNER JOIN (SELECT `sofa_model_id`, MIN(`variant_id`) AS `variant_id` FROM `sofa_configurations` GROUP BY `sofa_model_id` HAVING COUNT(DISTINCT `variant_id`) = 1) AS `sc` ON `sc`.`sofa_model_id` = `sm`.`id` SET `sm`.`variant_id` = `sc`.`variant_id` WHERE `sm`.`variant_id` IS NULL;",
    );
  },
  async down(queryInterface) {
    await queryInterface.sequelize.query(
      "ALTER TABLE `sofa_models` DROP FOREIGN KEY `fk_sofa_models_variant_id`;",
    );
    await queryInterface.sequelize.query(
      "ALTER TABLE `sofa_models` DROP COLUMN `variant_id`;",
    );
  },
};
