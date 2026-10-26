'use strict';

module.exports = (sequelize, DataTypes, Sequelize) => {
  const Notification = sequelize.define('Notification', {
    "id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: false, primaryKey: true, autoIncrement: true },
    "customer_id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    "user_id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    "channel": { type: DataTypes.ENUM("EMAIL", "SMS", "WHATSAPP", "IN_APP"), allowNull: false },
    "template_key": { type: DataTypes.STRING(80), allowNull: false },
    "recipient": { type: DataTypes.STRING(254), allowNull: false },
    "subject": { type: DataTypes.STRING(200), allowNull: true },
    "body": { type: DataTypes.TEXT, allowNull: false },
    "entity_type": { type: DataTypes.STRING(50), allowNull: true },
    "entity_id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    "status": { type: DataTypes.ENUM("QUEUED", "SENT", "FAILED"), allowNull: false, defaultValue: "QUEUED" },
    "provider_ref": { type: DataTypes.STRING(100), allowNull: true },
    "error_message": { type: DataTypes.STRING(255), allowNull: true },
    "sent_at": { type: DataTypes.DATE, allowNull: true },
    "created_at": { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.literal("CURRENT_TIMESTAMP(3)") }
  }, {
    tableName: 'notifications',
    timestamps: false,
    underscored: true,
    freezeTableName: true
  });

  return Notification;
};
