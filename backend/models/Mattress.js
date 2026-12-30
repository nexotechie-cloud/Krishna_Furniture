"use strict";

module.exports = (sequelize, DataTypes, Sequelize) => {
  const Mattress = sequelize.define(
    "Mattress",
    {
      id: {
        type: DataTypes.BIGINT.UNSIGNED,
        allowNull: false,
        primaryKey: true,
        autoIncrement: true,
      },
      product_code: {
        type: DataTypes.STRING(30),
        allowNull: false,
        unique: true,
      },
      name: { type: DataTypes.STRING(120), allowNull: false },
      category_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
      size_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
      variant_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
      color_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
      price: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: false,
        defaultValue: 0,
      },
      stock_status: {
        type: DataTypes.ENUM(
          "IN_STOCK",
          "LOW_STOCK",
          "OUT_OF_STOCK",
          "MADE_TO_ORDER",
        ),
        allowNull: false,
        defaultValue: "IN_STOCK",
      },
      slug: { type: DataTypes.STRING(160), allowNull: false, unique: true },
      meta_title: { type: DataTypes.STRING(160), allowNull: true },
      meta_description: { type: DataTypes.STRING(255), allowNull: true },
      warranty_months: {
        type: DataTypes.SMALLINT.UNSIGNED,
        allowNull: false,
        defaultValue: 12,
      },
      status: {
        type: DataTypes.ENUM("ACTIVE", "INACTIVE"),
        allowNull: false,
        defaultValue: "ACTIVE",
      },
      image_file_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },

      image_url: { type: DataTypes.STRING(500), allowNull: true },
      images: {
        type: DataTypes.JSON,
        allowNull: true,
        get() {
          const v = this.getDataValue("images");
          return typeof v === "string" ? JSON.parse(v) : v || [];
        },
      },
      color_variants: {
        type: DataTypes.JSON,
        allowNull: true,
        get() {
          const v = this.getDataValue("color_variants");
          return typeof v === "string" ? JSON.parse(v) : v || [];
        },
      },

      size_ids: {
        type: DataTypes.JSON,
        allowNull: true,
        get() {
          const v = this.getDataValue("size_ids");
          return typeof v === "string" ? JSON.parse(v) : v || [];
        },
      },
      specs: {
        type: DataTypes.JSON,
        allowNull: true,
        get() {
          const v = this.getDataValue("specs");
          return typeof v === "string" ? JSON.parse(v) : v || [];
        },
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
      tableName: "mattresses",
      timestamps: false,
      underscored: true,
      freezeTableName: true,
    },
  );

  return Mattress;
};
