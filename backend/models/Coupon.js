'use strict';

module.exports = (sequelize, DataTypes, Sequelize) => {
  const Coupon = sequelize.define('Coupon', {
    "id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: false, primaryKey: true, autoIncrement: true },
    "code": { type: DataTypes.STRING(40), allowNull: false, unique: true },
    "description": { type: DataTypes.STRING(255), allowNull: true },
    "discount_type": { type: DataTypes.ENUM("PERCENT", "FLAT"), allowNull: false },
    "discount_value": { type: DataTypes.DECIMAL(10, 2), allowNull: false },
    "min_order_amount": { type: DataTypes.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
    "max_discount_amount": { type: DataTypes.DECIMAL(12, 2), allowNull: true },
    "usage_limit": { type: DataTypes.INTEGER.UNSIGNED, allowNull: true },
    "used_count": { type: DataTypes.INTEGER.UNSIGNED, allowNull: false, defaultValue: 0 },
    "per_customer_limit": { type: DataTypes.SMALLINT.UNSIGNED, allowNull: false, defaultValue: 1 },
    "valid_from": { type: DataTypes.DATE, allowNull: false },
    "valid_until": { type: DataTypes.DATE, allowNull: true },
    "is_active": { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    "created_by": { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    "created_at": { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.literal("CURRENT_TIMESTAMP(3)") },
    "updated_at": { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.literal("CURRENT_TIMESTAMP(3)") }
  }, {
    tableName: 'coupons',
    timestamps: false,
    underscored: true,
    freezeTableName: true
  });

  return Coupon;
};
