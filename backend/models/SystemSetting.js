'use strict';

module.exports = (sequelize, DataTypes, Sequelize) => {
  const SystemSetting = sequelize.define('SystemSetting', {
    "id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: false, primaryKey: true, autoIncrement: true },
    "setting_key": { type: DataTypes.STRING(100), allowNull: false, unique: true },
    "setting_value": { type: DataTypes.TEXT, allowNull: false },
    "value_type": { type: DataTypes.ENUM("STRING", "NUMBER", "BOOLEAN", "JSON"), allowNull: false, defaultValue: "STRING" },
    "description": { type: DataTypes.STRING(255), allowNull: true },
    "updated_by": { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    "updated_at": { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.literal("CURRENT_TIMESTAMP(3)") }
  }, {
    tableName: 'system_settings',
    timestamps: false,
    underscored: true,
    freezeTableName: true
  });

  return SystemSetting;
};
