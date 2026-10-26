'use strict';

module.exports = (sequelize, DataTypes, Sequelize) => {
  const ProductionStageLog = sequelize.define('ProductionStageLog', {
    "id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: false, primaryKey: true, autoIncrement: true },
    "production_order_id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    "production_stage_id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    "started_at": { type: DataTypes.DATE, allowNull: false },
    "completed_at": { type: DataTypes.DATE, allowNull: true },
    "remarks": { type: DataTypes.STRING(300), allowNull: true },
    "updated_by": { type: DataTypes.BIGINT.UNSIGNED, allowNull: true }
  }, {
    tableName: 'production_stage_log',
    timestamps: false,
    underscored: true,
    freezeTableName: true
  });

  return ProductionStageLog;
};
