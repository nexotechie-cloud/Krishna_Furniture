'use strict';

module.exports = (sequelize, DataTypes, Sequelize) => sequelize.define('CustomerActivity', {
  id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false, primaryKey: true, autoIncrement: true },
  customer_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
  activity_session_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
  event_key: { type: DataTypes.CHAR(36), allowNull: true, unique: true },
  view_key: { type: DataTypes.CHAR(36), allowNull: true },
  tab_key: { type: DataTypes.CHAR(36), allowNull: true },
  activity_type: { type: DataTypes.STRING(40), allowNull: false },
  description: { type: DataTypes.STRING(500), allowNull: false },
  page_name: { type: DataTypes.STRING(120), allowNull: true },
  page_url: { type: DataTypes.STRING(500), allowNull: true },
  product_type: { type: DataTypes.ENUM('SOFA', 'MATTRESS'), allowNull: true },
  product_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
  product_name: { type: DataTypes.STRING(160), allowNull: true },
  product_image_url: { type: DataTypes.STRING(500), allowNull: true },
  occurred_at: { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP(3)') },
  last_seen_at: { type: DataTypes.DATE, allowNull: true },
  ended_at: { type: DataTypes.DATE, allowNull: true },
  duration_seconds: { type: DataTypes.INTEGER.UNSIGNED, allowNull: true },
  details: { type: DataTypes.JSON, allowNull: true },
  created_at: { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP(3)') },
}, { tableName: 'customer_activities', timestamps: false, underscored: true, freezeTableName: true });
