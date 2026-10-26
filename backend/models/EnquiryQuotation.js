'use strict';

module.exports = (sequelize, DataTypes, Sequelize) => {
  const EnquiryQuotation = sequelize.define('EnquiryQuotation', {
    "id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: false, primaryKey: true, autoIncrement: true },
    "enquiry_id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    "version_no": { type: DataTypes.SMALLINT.UNSIGNED, allowNull: false },
    "amount": { type: DataTypes.DECIMAL(12, 2), allowNull: false },
    "message": { type: DataTypes.TEXT, allowNull: true },
    "valid_until": { type: DataTypes.DATEONLY, allowNull: true },
    "status": { type: DataTypes.ENUM("SENT", "ACCEPTED", "REJECTED", "EXPIRED", "REVISED"), allowNull: false, defaultValue: "SENT" },
    "quoted_by": { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    "sent_at": { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.literal("CURRENT_TIMESTAMP(3)") },
    "responded_at": { type: DataTypes.DATE, allowNull: true }
  }, {
    tableName: 'enquiry_quotations',
    timestamps: false,
    underscored: true,
    freezeTableName: true
  });

  return EnquiryQuotation;
};
