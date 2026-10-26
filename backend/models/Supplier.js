'use strict';

module.exports = (sequelize, DataTypes, Sequelize) => {
  const Supplier = sequelize.define('Supplier', {
    "id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: false, primaryKey: true, autoIncrement: true },
    "name": { type: DataTypes.STRING(150), allowNull: false },
    "contact_person": { type: DataTypes.STRING(100), allowNull: true },
    "phone": { type: DataTypes.STRING(20), allowNull: true },
    "email": { type: DataTypes.STRING(254), allowNull: true },
    "gstin": { type: DataTypes.STRING(15), allowNull: true },
    "address": { type: DataTypes.STRING(300), allowNull: true },
    "is_active": { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    "created_at": { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.literal("CURRENT_TIMESTAMP(3)") },
    "updated_at": { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.literal("CURRENT_TIMESTAMP(3)") }
  }, {
    tableName: 'suppliers',
    timestamps: false,
    underscored: true,
    freezeTableName: true
  });

  return Supplier;
};
