'use strict';

module.exports = (sequelize, DataTypes, Sequelize) => {
  const Color = sequelize.define('Color', {
    "id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: false, primaryKey: true, autoIncrement: true },
    "color_group_id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    "name": { type: DataTypes.STRING(80), allowNull: false, unique: true },
    "hex_code": { type: DataTypes.CHAR(7), allowNull: false },
    "is_active": { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    "created_at": { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.literal("CURRENT_TIMESTAMP(3)") },
    "updated_at": { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.literal("CURRENT_TIMESTAMP(3)") }
  }, {
    tableName: 'colors',
    timestamps: false,
    underscored: true,
    freezeTableName: true
  });

  return Color;
};
