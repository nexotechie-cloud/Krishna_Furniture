'use strict';

const { addColumnIfMissing, changeColumnIfDefinitionDiffers, requireTable } = require('../migration-utils');

module.exports = {
  async up(queryInterface, Sequelize) {
    for (const [tableName, columnName, definition] of [
      ['users', 'username', Sequelize.STRING(100)],
      ['users', 'email', Sequelize.STRING(254)],
      ['users', 'password_hash', Sequelize.STRING(255)]
    ]) {
      await requireTable(queryInterface, tableName);
      const columns = await queryInterface.describeTable(tableName);
      if (!columns[columnName]) {
        await queryInterface.addColumn(tableName, columnName, { type: definition, allowNull: true });
      } else {
        const expectedType = definition.toString().toUpperCase();
        await changeColumnIfDefinitionDiffers(queryInterface, tableName, columnName, { type: definition, allowNull: true }, current =>
          current.allowNull !== true || !String(current.type).toUpperCase().includes(expectedType));
      }
    }

    await addColumnIfMissing(queryInterface, 'user_sessions', 'auth_mode', {
      type: Sequelize.ENUM('internal', 'customer'), allowNull: false, defaultValue: 'internal'
    });

    // TiDB Cloud does not support triggers. The existing nullable unique keys
    // remain in place; multiple NULL customer identifiers remain permitted.
  },

  async down() {
    throw new Error('This authentication schema migration is irreversible in production; columns and indexes are not removed.');
  }
};
