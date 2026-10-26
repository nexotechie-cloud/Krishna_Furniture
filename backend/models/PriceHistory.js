'use strict';

module.exports = (sequelize, DataTypes, Sequelize) => {
  const PriceHistory = sequelize.define('PriceHistory', {
    "id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: false, primaryKey: true, autoIncrement: true },
    "price_id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    "old_amount": { type: DataTypes.DECIMAL(12, 2), allowNull: true },
    "new_amount": { type: DataTypes.DECIMAL(12, 2), allowNull: false },
    "change_type": { type: DataTypes.ENUM("CREATED", "UPDATED", "ARCHIVED"), allowNull: false },
    "changed_by": { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    "changed_at": { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.literal("CURRENT_TIMESTAMP(3)") }
  }, {
    tableName: 'price_history',
    timestamps: false,
    underscored: true,
    freezeTableName: true
  });

  return PriceHistory;
};
