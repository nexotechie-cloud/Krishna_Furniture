'use strict';

module.exports = (sequelize, DataTypes, Sequelize) => {
  const Variant = sequelize.define('Variant', {
    "id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: false, primaryKey: true, autoIncrement: true },
    "product_type": { type: DataTypes.ENUM("SOFA", "MATTRESS"), allowNull: false },
    "name": { type: DataTypes.STRING(80), allowNull: false },
    "is_active": { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    "created_at": { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.literal("CURRENT_TIMESTAMP(3)") },
    "updated_at": { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.literal("CURRENT_TIMESTAMP(3)") }
  }, {
    tableName: 'variants',
    timestamps: false,
    underscored: true,
    freezeTableName: true
  });

  return Variant;
};
