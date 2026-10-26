'use strict';

module.exports = (sequelize, DataTypes, Sequelize) => {
  const PurchaseOrder = sequelize.define('PurchaseOrder', {
    "id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: false, primaryKey: true, autoIncrement: true },
    "po_no": { type: DataTypes.STRING(20), allowNull: false, unique: true },
    "supplier_id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    "order_date": { type: DataTypes.DATEONLY, allowNull: false },
    "expected_date": { type: DataTypes.DATEONLY, allowNull: true },
    "status": { type: DataTypes.ENUM("DRAFT", "SENT", "PARTIALLY_RECEIVED", "RECEIVED", "CANCELLED"), allowNull: false, defaultValue: "DRAFT" },
    "total_amount": { type: DataTypes.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
    "created_by": { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    "created_at": { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.literal("CURRENT_TIMESTAMP(3)") },
    "updated_at": { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.literal("CURRENT_TIMESTAMP(3)") }
  }, {
    tableName: 'purchase_orders',
    timestamps: false,
    underscored: true,
    freezeTableName: true
  });

  return PurchaseOrder;
};
