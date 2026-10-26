'use strict';

module.exports = (sequelize, DataTypes, Sequelize) => {
  const PaymentGatewayEvent = sequelize.define('PaymentGatewayEvent', {
    "id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: false, primaryKey: true, autoIncrement: true },
    "payment_id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    "gateway": { type: DataTypes.STRING(30), allowNull: false },
    "event_type": { type: DataTypes.STRING(60), allowNull: false },
    "gateway_event_id": { type: DataTypes.STRING(100), allowNull: false, unique: true },
    "payload": { type: DataTypes.JSON, allowNull: false },
    "signature_valid": { type: DataTypes.BOOLEAN, allowNull: false },
    "processed_at": { type: DataTypes.DATE, allowNull: true },
    "created_at": { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.literal("CURRENT_TIMESTAMP(3)") }
  }, {
    tableName: 'payment_gateway_events',
    timestamps: false,
    underscored: true,
    freezeTableName: true
  });

  return PaymentGatewayEvent;
};
