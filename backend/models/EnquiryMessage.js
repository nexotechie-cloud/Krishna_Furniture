'use strict';

module.exports = (sequelize, DataTypes, Sequelize) => {
  const EnquiryMessage = sequelize.define('EnquiryMessage', {
    "id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: false, primaryKey: true, autoIncrement: true },
    "enquiry_id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    "sender_type": { type: DataTypes.ENUM("CUSTOMER", "STAFF"), allowNull: false },
    "customer_id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    "user_id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    "message": { type: DataTypes.TEXT, allowNull: false },
    "created_at": { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.literal("CURRENT_TIMESTAMP(3)") }
  }, {
    tableName: 'enquiry_messages',
    timestamps: false,
    underscored: true,
    freezeTableName: true
  });

  return EnquiryMessage;
};
