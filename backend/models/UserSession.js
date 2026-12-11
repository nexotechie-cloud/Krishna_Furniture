'use strict';

module.exports = (sequelize, DataTypes, Sequelize) => {
  const UserSession = sequelize.define('UserSession', {
    "id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: false, primaryKey: true, autoIncrement: true },
    "user_id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    "auth_mode": { type: DataTypes.ENUM('internal', 'customer'), allowNull: false, defaultValue: 'internal' },
    "refresh_token_hash": { type: DataTypes.CHAR(64), allowNull: false, unique: true },
    "user_agent": { type: DataTypes.STRING(255), allowNull: true },
    "ip_address": { type: DataTypes.STRING(45), allowNull: true },
    "expires_at": { type: DataTypes.DATE, allowNull: false },
    "revoked_at": { type: DataTypes.DATE, allowNull: true },
    "created_at": { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.literal("CURRENT_TIMESTAMP(3)") }
  }, {
    tableName: 'user_sessions',
    timestamps: false,
    underscored: true,
    freezeTableName: true
  });

  return UserSession;
};
