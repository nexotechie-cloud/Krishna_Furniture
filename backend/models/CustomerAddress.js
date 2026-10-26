'use strict';

module.exports = (sequelize, DataTypes, Sequelize) => {
  const CustomerAddress = sequelize.define('CustomerAddress', {
    "id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: false, primaryKey: true, autoIncrement: true },
    "customer_id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    "label": { type: DataTypes.STRING(40), allowNull: true },
    "line1": { type: DataTypes.STRING(200), allowNull: false },
    "line2": { type: DataTypes.STRING(200), allowNull: true },
    "city": { type: DataTypes.STRING(80), allowNull: false },
    "state": { type: DataTypes.STRING(80), allowNull: false },
    "pincode": { type: DataTypes.STRING(10), allowNull: false },
    "is_default": { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    "created_at": { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.literal("CURRENT_TIMESTAMP(3)") },
    "updated_at": { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.literal("CURRENT_TIMESTAMP(3)") }
  }, {
    tableName: 'customer_addresses',
    timestamps: false,
    underscored: true,
    freezeTableName: true
  });

  return CustomerAddress;
};
