'use strict';

module.exports = (sequelize, DataTypes, Sequelize) => {
  const Invoice = sequelize.define('Invoice', {
    "id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: false, primaryKey: true, autoIncrement: true },
    "invoice_no": { type: DataTypes.STRING(30), allowNull: false, unique: true },
    "order_id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    "customer_id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    "invoice_date": { type: DataTypes.DATEONLY, allowNull: false },
    "billing_name": { type: DataTypes.STRING(150), allowNull: false },
    "billing_gstin": { type: DataTypes.STRING(15), allowNull: true },
    "billing_address": { type: DataTypes.STRING(500), allowNull: false },
    "place_of_supply": { type: DataTypes.STRING(80), allowNull: false },
    "taxable_amount": { type: DataTypes.DECIMAL(12, 2), allowNull: false },
    "cgst_amount": { type: DataTypes.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
    "sgst_amount": { type: DataTypes.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
    "igst_amount": { type: DataTypes.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
    "grand_total": { type: DataTypes.DECIMAL(12, 2), allowNull: false },
    "status": { type: DataTypes.ENUM("DRAFT", "ISSUED", "CANCELLED"), allowNull: false, defaultValue: "DRAFT" },
    "pdf_file_id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    "issued_by": { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    "created_at": { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.literal("CURRENT_TIMESTAMP(3)") },
    "updated_at": { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.literal("CURRENT_TIMESTAMP(3)") }
  }, {
    tableName: 'invoices',
    timestamps: false,
    underscored: true,
    freezeTableName: true
  });

  return Invoice;
};
