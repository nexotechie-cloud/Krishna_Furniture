'use strict';

module.exports = (sequelize, DataTypes, Sequelize) => {
  const OtpCode = sequelize.define('OtpCode', {
    "id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: false, primaryKey: true, autoIncrement: true },
    "purpose": { type: DataTypes.ENUM("LOGIN", "VERIFY_PHONE", "VERIFY_EMAIL", "RESET_PASSWORD"), allowNull: false },
    "customer_id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    "user_id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    "destination": { type: DataTypes.STRING(254), allowNull: false },
    "code_hash": { type: DataTypes.CHAR(64), allowNull: false },
    "attempts": { type: DataTypes.TINYINT.UNSIGNED, allowNull: false, defaultValue: 0 },
    "expires_at": { type: DataTypes.DATE, allowNull: false },
    "used_at": { type: DataTypes.DATE, allowNull: true },
    "created_at": { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.literal("CURRENT_TIMESTAMP(3)") }
  }, {
    tableName: 'otp_codes',
    timestamps: false,
    underscored: true,
    freezeTableName: true
  });

  return OtpCode;
};
