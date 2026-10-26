'use strict';

module.exports = (sequelize, DataTypes, Sequelize) => {
  const PasswordResetToken = sequelize.define('PasswordResetToken', {
    "id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: false, primaryKey: true, autoIncrement: true },
    "user_id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    "token_hash": { type: DataTypes.CHAR(64), allowNull: false, unique: true },
    "expires_at": { type: DataTypes.DATE, allowNull: false },
    "used_at": { type: DataTypes.DATE, allowNull: true },
    "created_at": { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.literal("CURRENT_TIMESTAMP(3)") }
  }, {
    tableName: 'password_reset_tokens',
    timestamps: false,
    underscored: true,
    freezeTableName: true
  });

  return PasswordResetToken;
};
