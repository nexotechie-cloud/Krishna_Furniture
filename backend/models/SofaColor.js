'use strict';

module.exports = (sequelize, DataTypes, Sequelize) => {
  const SofaColor = sequelize.define('SofaColor', {
    "sofa_model_id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: false, primaryKey: true },
    "color_id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: false, primaryKey: true },
    "price": { type: DataTypes.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
    "stock_status": { type: DataTypes.ENUM("IN_STOCK", "OUT_OF_STOCK", "LOW_STOCK"), allowNull: false, defaultValue: "IN_STOCK" },
    "status": { type: DataTypes.ENUM("ACTIVE", "DRAFT"), allowNull: false, defaultValue: "DRAFT" }
  }, {
    tableName: 'sofa_colors',
    timestamps: false,
    underscored: true,
    freezeTableName: true
  });

  return SofaColor;
};
