'use strict';

module.exports = (sequelize, DataTypes, Sequelize) => {
  const OrderItem = sequelize.define('OrderItem', {
    "id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: false, primaryKey: true, autoIncrement: true },
    "order_id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    "product_type": { type: DataTypes.ENUM("SOFA", "MATTRESS"), allowNull: false },
    "sofa_model_id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    "sofa_configuration_id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    "mattress_id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    "color_id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    "product_name": { type: DataTypes.STRING(150), allowNull: false },
    "variant_name": { type: DataTypes.STRING(80), allowNull: true },
    "quality_name": { type: DataTypes.STRING(80), allowNull: true },
    "size_name": { type: DataTypes.STRING(80), allowNull: true },
    "color_name": { type: DataTypes.STRING(80), allowNull: true },
    "sku": { type: DataTypes.STRING(50), allowNull: false },
    "hsn_code": { type: DataTypes.STRING(10), allowNull: true },
    "tax_rate": { type: DataTypes.DECIMAL(5, 2), allowNull: false, defaultValue: 0 },
    "custom_spec": { type: DataTypes.JSON, allowNull: true },
    "quantity": { type: DataTypes.SMALLINT.UNSIGNED, allowNull: false, defaultValue: 1 },
    "unit_price": { type: DataTypes.DECIMAL(12, 2), allowNull: false },
    "line_total": { type: DataTypes.DECIMAL(12, 2), allowNull: false }
  }, {
    tableName: 'order_items',
    timestamps: false,
    underscored: true,
    freezeTableName: true
  });

  return OrderItem;
};
