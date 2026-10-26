'use strict';

module.exports = (sequelize, DataTypes, Sequelize) => {
  const Customer = sequelize.define('Customer', {
    "id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: false, primaryKey: true, autoIncrement: true },
    "full_name": { type: DataTypes.STRING(150), allowNull: false },
    "email": { type: DataTypes.STRING(254), allowNull: false, unique: true },
    "phone": { type: DataTypes.STRING(20), allowNull: true },
    "password_hash": { type: DataTypes.STRING(255), allowNull: true },
    "email_verified_at": { type: DataTypes.DATE, allowNull: true },
    "phone_verified_at": { type: DataTypes.DATE, allowNull: true },
    "is_active": { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    "created_at": { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.literal("CURRENT_TIMESTAMP(3)") },
    "updated_at": { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.literal("CURRENT_TIMESTAMP(3)") },
    "deleted_at": { type: DataTypes.DATE, allowNull: true }
  }, {
    tableName: 'customers',
    timestamps: false,
    underscored: true,
    freezeTableName: true
  });

  return Customer;
};
