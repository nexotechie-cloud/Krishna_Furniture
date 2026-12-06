'use strict';

module.exports = (sequelize, DataTypes, Sequelize) => sequelize.define('CustomerActivitySession', {
  id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false, primaryKey: true, autoIncrement: true },
  session_key: { type: DataTypes.CHAR(36), allowNull: false, unique: true },
  customer_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
  user_session_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false, unique: true },
  started_at: { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP(3)') },
  last_seen_at: { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP(3)') },
  ended_at: { type: DataTypes.DATE, allowNull: true },
  duration_seconds: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false, defaultValue: 0 },
  created_at: { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP(3)') },
}, { tableName: 'customer_activity_sessions', timestamps: false, underscored: true, freezeTableName: true });
