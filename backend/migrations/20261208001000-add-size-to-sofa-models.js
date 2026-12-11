"use strict";

module.exports = {
  async up(queryInterface) {
    await queryInterface.sequelize.query(
      "ALTER TABLE `sofa_models` ADD COLUMN `size_id` BIGINT UNSIGNED NULL AFTER `variant_id`;",
    );
    await queryInterface.sequelize.query(
      "ALTER TABLE `sofa_models` ADD CONSTRAINT `fk_sofa_models_size_id` FOREIGN KEY (`size_id`) REFERENCES `sizes` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE;",
    );
    await queryInterface.sequelize.query(
      "UPDATE `sofa_models` AS `sm` INNER JOIN (SELECT `sofa_model_id`, MIN(`size_id`) AS `size_id` FROM `sofa_configurations` GROUP BY `sofa_model_id` HAVING COUNT(DISTINCT `size_id`) = 1) AS `sc` ON `sc`.`sofa_model_id` = `sm`.`id` SET `sm`.`size_id` = `sc`.`size_id` WHERE `sm`.`size_id` IS NULL;",
    );
  },
  async down(queryInterface) {
    await queryInterface.sequelize.query(
      "ALTER TABLE `sofa_models` DROP FOREIGN KEY `fk_sofa_models_size_id`;",
    );
    await queryInterface.sequelize.query(
      "ALTER TABLE `sofa_models` DROP COLUMN `size_id`;",
    );
  },
};
