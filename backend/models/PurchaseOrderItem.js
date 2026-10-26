'use strict';

module.exports = (sequelize, DataTypes, Sequelize) => {
  const PurchaseOrderItem = sequelize.define('PurchaseOrderItem', {
    "id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: false, primaryKey: true, autoIncrement: true },
    "purchase_order_id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    "material_id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    "quantity": { type: DataTypes.DECIMAL(12, 3), allowNull: false },
    "received_qty": { type: DataTypes.DECIMAL(12, 3), allowNull: false, defaultValue: 0 },
    "unit_cost": { type: DataTypes.DECIMAL(12, 2), allowNull: false },
    "line_total": { type: DataTypes.DECIMAL(12, 2), allowNull: false }
  }, {
    tableName: 'purchase_order_items',
    timestamps: false,
    underscored: true,
    freezeTableName: true
  });

  return PurchaseOrderItem;
};
