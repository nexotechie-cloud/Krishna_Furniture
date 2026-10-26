'use strict';

module.exports = (sequelize, DataTypes, Sequelize) => {
  const Price = sequelize.define('Price', {
    "id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: false, primaryKey: true, autoIncrement: true },
    "product_type": { type: DataTypes.ENUM("SOFA", "MATTRESS"), allowNull: false },
    "sofa_model_id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    "mattress_id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    "variant_id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    "quality_id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    "size_id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    "color_group_id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    "amount": { type: DataTypes.DECIMAL(12, 2), allowNull: false },
    "effective_date": { type: DataTypes.DATEONLY, allowNull: false },
    "status": { type: DataTypes.ENUM("ACTIVE", "ARCHIVED"), allowNull: false, defaultValue: "ACTIVE" },
    "archived_at": { type: DataTypes.DATE, allowNull: true },
    "created_by": { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    "created_at": { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.literal("CURRENT_TIMESTAMP(3)") },
    "updated_at": { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.literal("CURRENT_TIMESTAMP(3)") }
  }, {
    tableName: 'prices',
    timestamps: false,
    underscored: true,
    freezeTableName: true
  });

  return Price;
};
