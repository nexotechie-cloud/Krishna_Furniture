'use strict';

module.exports = {
  async up(queryInterface) {
    await queryInterface.sequelize.query(
      "ALTER TABLE `reviews` DROP CONSTRAINT `chk_reviews_rating`;",
    );
    await queryInterface.sequelize.query(
      "ALTER TABLE `reviews` MODIFY `rating` DECIMAL(2,1) NOT NULL;",
    );
    await queryInterface.sequelize.query(
      "ALTER TABLE `reviews` ADD CONSTRAINT `chk_reviews_rating` CHECK (`rating` BETWEEN 0.5 AND 5);",
    );
  },

  async down(queryInterface) {
    await queryInterface.sequelize.query(
      "ALTER TABLE `reviews` DROP CONSTRAINT `chk_reviews_rating`;",
    );
    await queryInterface.sequelize.query(
      "ALTER TABLE `reviews` MODIFY `rating` TINYINT UNSIGNED NOT NULL;",
    );
    await queryInterface.sequelize.query(
      "ALTER TABLE `reviews` ADD CONSTRAINT `chk_reviews_rating` CHECK (`rating` BETWEEN 1 AND 5);",
    );
  },
};
