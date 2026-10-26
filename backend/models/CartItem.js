'use strict';

module.exports = (sequelize, DataTypes, Sequelize) => {
  const CartItem = sequelize.define('CartItem', {
    "id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: false, primaryKey: true, autoIncrement: true },
    "cart_id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    "product_type": { type: DataTypes.ENUM("SOFA", "MATTRESS"), allowNull: false },
    "sofa_model_id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    "sofa_configuration_id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    "mattress_id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    "color_id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    "quantity": { type: DataTypes.SMALLINT.UNSIGNED, allowNull: false, defaultValue: 1 },
    "unit_price": { type: DataTypes.DECIMAL(12, 2), allowNull: false },
    "custom_spec": { type: DataTypes.JSON, allowNull: true },
    "created_at": { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.literal("CURRENT_TIMESTAMP(3)") },
    "updated_at": { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.literal("CURRENT_TIMESTAMP(3)") }
  }, {
    tableName: 'cart_items',
    timestamps: false,
    underscored: true,
    freezeTableName: true
  });

  return CartItem;
};
