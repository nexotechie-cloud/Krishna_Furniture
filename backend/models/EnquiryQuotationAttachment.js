'use strict';

module.exports = (sequelize, DataTypes, Sequelize) => sequelize.define('EnquiryQuotationAttachment', {
  id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false, primaryKey: true, autoIncrement: true },
  quotation_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
  file_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
  created_at: { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP(3)') }
}, {
  tableName: 'enquiry_quotation_attachments',
  timestamps: false,
  underscored: true,
  freezeTableName: true
});
