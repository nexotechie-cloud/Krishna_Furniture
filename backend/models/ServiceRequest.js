'use strict';

module.exports = (sequelize, DataTypes, Sequelize) => {
  const ServiceRequest = sequelize.define('ServiceRequest', {
    "id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: false, primaryKey: true, autoIncrement: true },
    "request_no": { type: DataTypes.STRING(20), allowNull: false, unique: true },
    "order_id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    "order_item_id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    "customer_id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    "request_type": { type: DataTypes.ENUM("REPAIR", "WARRANTY_CLAIM", "RETURN", "REPLACEMENT", "REFUND", "OTHER"), allowNull: false },
    "description": { type: DataTypes.TEXT, allowNull: false },
    "priority": { type: DataTypes.ENUM("LOW", "NORMAL", "HIGH", "URGENT"), allowNull: false, defaultValue: "NORMAL" },
    "status": { type: DataTypes.ENUM("OPEN", "INSPECTION_SCHEDULED", "IN_PROGRESS", "RESOLVED", "REJECTED", "CLOSED"), allowNull: false, defaultValue: "OPEN" },
    "assigned_to": { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    "inspection_date": { type: DataTypes.DATEONLY, allowNull: true },
    "resolution_note": { type: DataTypes.TEXT, allowNull: true },
    "refund_amount": { type: DataTypes.DECIMAL(12, 2), allowNull: true },
    "resolved_at": { type: DataTypes.DATE, allowNull: true },
    "created_at": { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.literal("CURRENT_TIMESTAMP(3)") },
    "updated_at": { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.literal("CURRENT_TIMESTAMP(3)") }
  }, {
    tableName: 'service_requests',
    timestamps: false,
    underscored: true,
    freezeTableName: true
  });

  return ServiceRequest;
};
