'use strict';

module.exports = (sequelize, DataTypes, Sequelize) => {
  const Wishlist = sequelize.define('Wishlist', {
    "id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: false, primaryKey: true, autoIncrement: true },
    "customer_id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    "sofa_model_id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    "mattress_id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    "saved_config": { type: DataTypes.JSON, allowNull: true },
    "created_at": { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.literal("CURRENT_TIMESTAMP(3)") }
  }, {
    tableName: 'wishlists',
    timestamps: false,
    underscored: true,
    freezeTableName: true
  });

  return Wishlist;
};
