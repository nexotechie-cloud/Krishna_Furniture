'use strict';

module.exports = (sequelize, DataTypes, Sequelize) => {
  const Cart = sequelize.define('Cart', {
    "id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: false, primaryKey: true, autoIncrement: true },
    "customer_id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    "session_token": { type: DataTypes.CHAR(64), allowNull: true, unique: true },
    "coupon_id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    "status": { type: DataTypes.ENUM("ACTIVE", "CONVERTED", "ABANDONED"), allowNull: false, defaultValue: "ACTIVE" },
    "expires_at": { type: DataTypes.DATE, allowNull: true },
    "created_at": { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.literal("CURRENT_TIMESTAMP(3)") },
    "updated_at": { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.literal("CURRENT_TIMESTAMP(3)") }
  }, {
    tableName: 'carts',
    timestamps: false,
    underscored: true,
    freezeTableName: true
  });

  return Cart;
};
