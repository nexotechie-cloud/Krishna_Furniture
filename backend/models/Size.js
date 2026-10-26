'use strict';

module.exports = (sequelize, DataTypes, Sequelize) => {
  const Size = sequelize.define('Size', {
    "id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: false, primaryKey: true, autoIncrement: true },
    "product_type": { type: DataTypes.ENUM("SOFA", "MATTRESS"), allowNull: false },
    "name": { type: DataTypes.STRING(80), allowNull: false },
    "dimensions": { type: DataTypes.STRING(60), allowNull: true },
    "is_active": { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    "created_at": { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.literal("CURRENT_TIMESTAMP(3)") },
    "updated_at": { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.literal("CURRENT_TIMESTAMP(3)") }
  }, {
    tableName: 'sizes',
    timestamps: false,
    underscored: true,
    freezeTableName: true
  });

  return Size;
};
