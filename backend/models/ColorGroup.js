'use strict';

module.exports = (sequelize, DataTypes, Sequelize) => {
  const ColorGroup = sequelize.define('ColorGroup', {
    "id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: false, primaryKey: true, autoIncrement: true },
    "name": { type: DataTypes.STRING(80), allowNull: false, unique: true },
    "description": { type: DataTypes.STRING(255), allowNull: true },
    "is_active": { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    "created_at": { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.literal("CURRENT_TIMESTAMP(3)") },
    "updated_at": { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.literal("CURRENT_TIMESTAMP(3)") }
  }, {
    tableName: 'color_groups',
    timestamps: false,
    underscored: true,
    freezeTableName: true
  });

  return ColorGroup;
};
