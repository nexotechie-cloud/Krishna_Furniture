'use strict';

module.exports = (sequelize, DataTypes, Sequelize) => {
  const Permission = sequelize.define('Permission', {
    "id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: false, primaryKey: true, autoIncrement: true },
    "name": { type: DataTypes.STRING(150), allowNull: false, unique: true },
    "display_name": { type: DataTypes.STRING(150), allowNull: false },
    "description": { type: DataTypes.STRING(255), allowNull: true },
    "module": { type: DataTypes.STRING(100), allowNull: true },
    "created_at": { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.literal("CURRENT_TIMESTAMP(3)") }
  }, {
    tableName: 'permissions',
    timestamps: false,
    underscored: true,
    freezeTableName: true
  });

  return Permission;
};
