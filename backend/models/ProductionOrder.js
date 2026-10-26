'use strict';

module.exports = (sequelize, DataTypes, Sequelize) => {
  const ProductionOrder = sequelize.define('ProductionOrder', {
    "id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: false, primaryKey: true, autoIncrement: true },
    "order_item_id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    "production_stage_id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    "production_team_id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    "priority": { type: DataTypes.ENUM("LOW", "NORMAL", "HIGH", "URGENT"), allowNull: false, defaultValue: "NORMAL" },
    "status": { type: DataTypes.ENUM("PENDING", "IN_PROGRESS", "QUALITY_CHECK", "COMPLETED", "DELAYED"), allowNull: false, defaultValue: "PENDING" },
    "start_date": { type: DataTypes.DATEONLY, allowNull: true },
    "expected_completion_date": { type: DataTypes.DATEONLY, allowNull: false },
    "completed_at": { type: DataTypes.DATE, allowNull: true },
    "delay_reason": { type: DataTypes.STRING(255), allowNull: true },
    "notes": { type: DataTypes.STRING(500), allowNull: true },
    "created_at": { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.literal("CURRENT_TIMESTAMP(3)") },
    "updated_at": { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.literal("CURRENT_TIMESTAMP(3)") }
  }, {
    tableName: 'production_orders',
    timestamps: false,
    underscored: true,
    freezeTableName: true
  });

  return ProductionOrder;
};
