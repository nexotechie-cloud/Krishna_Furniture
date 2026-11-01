'use strict';

module.exports = {
  async up(queryInterface) {
    await queryInterface.sequelize.query(
      "ALTER TABLE `files` MODIFY `uploaded_by` BIGINT UNSIGNED NULL;"
    );
  },

  async down(queryInterface) {
    const [[user]] = await queryInterface.sequelize.query(
      'SELECT MIN(`id`) AS `id` FROM `users`;'
    );
    const [[usage]] = await queryInterface.sequelize.query(
      'SELECT COUNT(*) AS `count` FROM `files` WHERE `uploaded_by` IS NULL;'
    );
    if (Number(usage.count) > 0 && !user.id) {
      throw new Error('Cannot restore required files.uploaded_by while files have no uploader and users is empty.');
    }
    if (Number(usage.count) > 0) {
      await queryInterface.sequelize.query(
        'UPDATE `files` SET `uploaded_by` = ? WHERE `uploaded_by` IS NULL;',
        { replacements: [user.id] }
      );
    }
    await queryInterface.sequelize.query(
      'ALTER TABLE `files` MODIFY `uploaded_by` BIGINT UNSIGNED NOT NULL;'
    );
  }
};
