'use strict';

module.exports = (sequelize, DataTypes, Sequelize) => {
  const ShippingZone = sequelize.define('ShippingZone', {
    "id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: false, primaryKey: true, autoIncrement: true },
    "pincode": { type: DataTypes.STRING(10), allowNull: false, unique: true },
    "city": { type: DataTypes.STRING(80), allowNull: false },
    "state": { type: DataTypes.STRING(80), allowNull: false },
    "is_serviceable": { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    "delivery_charge": { type: DataTypes.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
    "estimated_days": { type: DataTypes.SMALLINT.UNSIGNED, allowNull: false },
    "created_at": { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.literal("CURRENT_TIMESTAMP(3)") },
    "updated_at": { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.literal("CURRENT_TIMESTAMP(3)") }
  }, {
    tableName: 'shipping_zones',
    timestamps: false,
    underscored: true,
    freezeTableName: true
  });

  return ShippingZone;
};
