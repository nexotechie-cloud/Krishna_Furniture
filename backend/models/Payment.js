'use strict';

module.exports = (sequelize, DataTypes, Sequelize) => {
  const Payment = sequelize.define('Payment', {
    "id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: false, primaryKey: true, autoIncrement: true },
    "order_id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    "payment_type": { type: DataTypes.ENUM("ADVANCE", "BALANCE", "REFUND"), allowNull: false },
    "amount": { type: DataTypes.DECIMAL(12, 2), allowNull: false },
    "method": { type: DataTypes.ENUM("UPI", "CARD", "CASH", "BANK_TRANSFER", "CHEQUE"), allowNull: false },
    "status": { type: DataTypes.ENUM("PENDING", "SUCCESS", "FAILED"), allowNull: false, defaultValue: "PENDING" },
    "transaction_ref": { type: DataTypes.STRING(100), allowNull: true },
    "paid_at": { type: DataTypes.DATE, allowNull: true },
    "recorded_by": { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    "created_at": { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.literal("CURRENT_TIMESTAMP(3)") }
  }, {
    tableName: 'payments',
    timestamps: false,
    underscored: true,
    freezeTableName: true
  });

  return Payment;
};
