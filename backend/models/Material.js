'use strict';

module.exports = (sequelize, DataTypes, Sequelize) => {
  const Material = sequelize.define('Material', {
    "id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: false, primaryKey: true, autoIncrement: true },
    "material_code": { type: DataTypes.STRING(30), allowNull: false, unique: true },
    "name": { type: DataTypes.STRING(150), allowNull: false },
    "material_type": { type: DataTypes.ENUM("FABRIC", "LEATHER", "FOAM", "WOOD", "HARDWARE", "OTHER"), allowNull: false },
    "unit": { type: DataTypes.ENUM("METER", "KG", "PIECE", "SQFT", "LITRE"), allowNull: false },
    "stock_qty": { type: DataTypes.DECIMAL(12, 3), allowNull: false, defaultValue: 0 },
    "reorder_level": { type: DataTypes.DECIMAL(12, 3), allowNull: false, defaultValue: 0 },
    "unit_cost": { type: DataTypes.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
    "supplier_id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    "is_active": { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    "created_at": { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.literal("CURRENT_TIMESTAMP(3)") },
    "updated_at": { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.literal("CURRENT_TIMESTAMP(3)") }
  }, {
    tableName: 'materials',
    timestamps: false,
    underscored: true,
    freezeTableName: true
  });

  return Material;
};
