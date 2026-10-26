'use strict';

module.exports = (sequelize, DataTypes, Sequelize) => {
  const Role = sequelize.define('Role', {
    "id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: false, primaryKey: true, autoIncrement: true },
    "name": { type: DataTypes.STRING(100), allowNull: false, unique: true },
    "display_name": { type: DataTypes.STRING(150), allowNull: false },
    "description": { type: DataTypes.STRING(255), allowNull: true },
    "is_system": { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    "is_active": { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    "created_at": { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.literal("CURRENT_TIMESTAMP(3)") },
    "updated_at": { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.literal("CURRENT_TIMESTAMP(3)") }
  }, {
    tableName: 'roles',
    timestamps: false,
    underscored: true,
    freezeTableName: true
  });

  return Role;
};
