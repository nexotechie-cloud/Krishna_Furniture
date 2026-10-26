'use strict';

module.exports = (sequelize, DataTypes, Sequelize) => {
  const OrderStatusHistory = sequelize.define('OrderStatusHistory', {
    "id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: false, primaryKey: true, autoIncrement: true },
    "order_id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    "from_status": { type: DataTypes.STRING(30), allowNull: true },
    "to_status": { type: DataTypes.STRING(30), allowNull: false },
    "remarks": { type: DataTypes.STRING(255), allowNull: true },
    "changed_by": { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    "changed_at": { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.literal("CURRENT_TIMESTAMP(3)") }
  }, {
    tableName: 'order_status_history',
    timestamps: false,
    underscored: true,
    freezeTableName: true
  });

  return OrderStatusHistory;
};
