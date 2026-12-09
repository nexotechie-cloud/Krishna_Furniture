'use strict';

const columnDefinition = Sequelize => ({
  type: Sequelize.ENUM('internal', 'customer'),
  allowNull: false,
  defaultValue: 'internal'
});

module.exports = {
  async up(queryInterface, Sequelize) {
    // This is a forward repair for databases where the earlier migration was
    // skipped or its schema change was lost. Avoid duplicate-column failures.
    const columns = await queryInterface.describeTable('user_sessions');
    if (!columns.auth_mode) {
      await queryInterface.addColumn('user_sessions', 'auth_mode', columnDefinition(Sequelize));
    }
  },

  async down(queryInterface) {
    const columns = await queryInterface.describeTable('user_sessions');
    if (columns.auth_mode) await queryInterface.removeColumn('user_sessions', 'auth_mode');
  }
};
