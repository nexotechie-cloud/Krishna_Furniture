'use strict';

module.exports = (sequelize, DataTypes, Sequelize) => {
  const Delivery = sequelize.define('Delivery', {
    "id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: false, primaryKey: true, autoIncrement: true },
    "order_id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    "status": { type: DataTypes.ENUM("NOT_SCHEDULED", "SCHEDULED", "READY_FOR_DISPATCH", "DISPATCHED", "IN_TRANSIT", "OUT_FOR_DELIVERY", "DELIVERED", "FAILED"), allowNull: false, defaultValue: "NOT_SCHEDULED" },
    "scheduled_date": { type: DataTypes.DATEONLY, allowNull: true },
    "dispatched_at": { type: DataTypes.DATE, allowNull: true },
    "delivered_at": { type: DataTypes.DATE, allowNull: true },
    "carrier_name": { type: DataTypes.STRING(100), allowNull: true },
    "tracking_reference": { type: DataTypes.STRING(100), allowNull: true },
    "vehicle_no": { type: DataTypes.STRING(20), allowNull: true },
    "received_by": { type: DataTypes.STRING(100), allowNull: true },
    "remarks": { type: DataTypes.STRING(255), allowNull: true },
    "updated_by": { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    "created_at": { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.literal("CURRENT_TIMESTAMP(3)") },
    "updated_at": { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.literal("CURRENT_TIMESTAMP(3)") }
  }, {
    tableName: 'deliveries',
    timestamps: false,
    underscored: true,
    freezeTableName: true
  });

  return Delivery;
};
