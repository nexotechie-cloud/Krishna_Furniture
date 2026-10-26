'use strict';

module.exports = (sequelize, DataTypes, Sequelize) => {
  const StoreLocation = sequelize.define('StoreLocation', {
    "id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: false, primaryKey: true, autoIncrement: true },
    "name": { type: DataTypes.STRING(120), allowNull: false },
    "address_line": { type: DataTypes.STRING(250), allowNull: false },
    "city": { type: DataTypes.STRING(80), allowNull: false },
    "state": { type: DataTypes.STRING(80), allowNull: false },
    "pincode": { type: DataTypes.STRING(10), allowNull: false },
    "phone": { type: DataTypes.STRING(20), allowNull: true },
    "opening_hours": { type: DataTypes.STRING(200), allowNull: true },
    "latitude": { type: DataTypes.DECIMAL(9, 6), allowNull: true },
    "longitude": { type: DataTypes.DECIMAL(9, 6), allowNull: true },
    "is_active": { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    "created_at": { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.literal("CURRENT_TIMESTAMP(3)") },
    "updated_at": { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.literal("CURRENT_TIMESTAMP(3)") }
  }, {
    tableName: 'store_locations',
    timestamps: false,
    underscored: true,
    freezeTableName: true
  });

  return StoreLocation;
};
