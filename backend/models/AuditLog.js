'use strict';

module.exports = (sequelize, DataTypes, Sequelize) => {
  const AuditLog = sequelize.define('AuditLog', {
    "id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: false, primaryKey: true, autoIncrement: true },
    "user_id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    "action": { type: DataTypes.STRING(60), allowNull: false },
    "entity_type": { type: DataTypes.STRING(50), allowNull: false },
    "entity_id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    "old_values": { type: DataTypes.JSON, allowNull: true },
    "new_values": { type: DataTypes.JSON, allowNull: true },
    "ip_address": { type: DataTypes.STRING(45), allowNull: true },
    "user_agent": { type: DataTypes.STRING(255), allowNull: true },
    "created_at": { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.literal("CURRENT_TIMESTAMP(3)") }
  }, {
    tableName: 'audit_logs',
    timestamps: false,
    underscored: true,
    freezeTableName: true
  });

  return AuditLog;
};
