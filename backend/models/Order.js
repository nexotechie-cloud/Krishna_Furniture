'use strict';

module.exports = (sequelize, DataTypes, Sequelize) => {
  const Order = sequelize.define('Order', {
    "id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: false, primaryKey: true, autoIncrement: true },
    "order_no": { type: DataTypes.STRING(20), allowNull: false, unique: true },
    "customer_id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    "shipping_address_id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    "enquiry_id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    "source": { type: DataTypes.ENUM("WEBSITE", "ADMIN", "ENQUIRY"), allowNull: false, defaultValue: "WEBSITE" },
    "order_date": { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.literal("CURRENT_TIMESTAMP(3)") },
    "subtotal": { type: DataTypes.DECIMAL(12, 2), allowNull: false },
    "discount_amount": { type: DataTypes.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
    "total_amount": { type: DataTypes.DECIMAL(12, 2), allowNull: false },
    "advance_paid": { type: DataTypes.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
    "balance_due": { type: DataTypes.DECIMAL(12, 2), allowNull: false },
    "shipping_amount": { type: DataTypes.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
    "tax_amount": { type: DataTypes.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
    "coupon_id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    "payment_status": { type: DataTypes.ENUM("PENDING", "PARTIAL", "PAID", "REFUNDED"), allowNull: false, defaultValue: "PENDING" },
    "order_status": { type: DataTypes.ENUM("NEW", "AWAITING_ADVANCE", "CONFIRMED", "IN_PRODUCTION", "READY_FOR_DISPATCH", "DISPATCHED", "DELIVERED", "CANCELLED"), allowNull: false, defaultValue: "NEW" },
    "expected_delivery_date": { type: DataTypes.DATEONLY, allowNull: true },
    "cancel_reason": { type: DataTypes.STRING(255), allowNull: true },
    "created_by": { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    "created_at": { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.literal("CURRENT_TIMESTAMP(3)") },
    "updated_at": { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.literal("CURRENT_TIMESTAMP(3)") }
  }, {
    tableName: 'orders',
    timestamps: false,
    underscored: true,
    freezeTableName: true
  });

  return Order;
};
