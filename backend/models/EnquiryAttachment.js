'use strict';

module.exports = (sequelize, DataTypes, Sequelize) => {
  const EnquiryAttachment = sequelize.define('EnquiryAttachment', {
    "id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: false, primaryKey: true, autoIncrement: true },
    "enquiry_id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    "file_id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    "caption": { type: DataTypes.STRING(150), allowNull: true },
    "created_at": { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.literal("CURRENT_TIMESTAMP(3)") }
  }, {
    tableName: 'enquiry_attachments',
    timestamps: false,
    underscored: true,
    freezeTableName: true
  });

  return EnquiryAttachment;
};
