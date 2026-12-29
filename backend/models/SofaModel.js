"use strict";

module.exports = (sequelize, DataTypes, Sequelize) => {
  const SofaModel = sequelize.define(
    "SofaModel",
    {
      id: {
        type: DataTypes.BIGINT.UNSIGNED,
        allowNull: false,
        primaryKey: true,
        autoIncrement: true,
      },
      model_code: {
        type: DataTypes.STRING(30),
        allowNull: false,
        unique: true,
      },
      name: { type: DataTypes.STRING(120), allowNull: false },
      sofa_type: {
        type: DataTypes.ENUM(
          "2_SEATER",
          "3_SEATER",
          "5_SEATER",
          "L_SHAPE",
          "CHAISE",
        ),
        allowNull: false,
      },
      quality_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
      variant_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
      size_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
      description: { type: DataTypes.TEXT, allowNull: true },
      starting_price: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: false,
        defaultValue: 0,
      },
      stock_status: {
        type: DataTypes.ENUM("IN_STOCK", "OUT_OF_STOCK", "LOW_STOCK"),
        allowNull: false,
        defaultValue: "IN_STOCK",
      },
      badge: { type: DataTypes.STRING(40), allowNull: true },
      slug: { type: DataTypes.STRING(160), allowNull: false, unique: true },
      meta_title: { type: DataTypes.STRING(160), allowNull: true },
      meta_description: { type: DataTypes.STRING(255), allowNull: true },
      warranty_months: {
        type: DataTypes.SMALLINT.UNSIGNED,
        allowNull: false,
        defaultValue: 12,
      },
      status: {
        type: DataTypes.ENUM("DRAFT", "ACTIVE", "INACTIVE"),
        allowNull: false,
        defaultValue: "DRAFT",
      },
      created_by: { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
      created_at: {
        type: DataTypes.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal("CURRENT_TIMESTAMP(3)"),
      },
      updated_at: {
        type: DataTypes.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal("CURRENT_TIMESTAMP(3)"),
      },
      deleted_at: { type: DataTypes.DATE, allowNull: true },
    },
    {
      tableName: "sofa_models",
      timestamps: false,
      underscored: true,
      freezeTableName: true,
    },
  );

  return SofaModel;
};
