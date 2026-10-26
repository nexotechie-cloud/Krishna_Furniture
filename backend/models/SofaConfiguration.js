'use strict';

module.exports = (sequelize, DataTypes, Sequelize) => {
  const SofaConfiguration = sequelize.define('SofaConfiguration', {
    "id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: false, primaryKey: true, autoIncrement: true },
    "sofa_model_id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    "variant_id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    "quality_id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    "size_id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    "sku": { type: DataTypes.STRING(50), allowNull: false, unique: true },
    "is_active": { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    "created_at": { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.literal("CURRENT_TIMESTAMP(3)") },
    "updated_at": { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.literal("CURRENT_TIMESTAMP(3)") }
  }, {
    tableName: 'sofa_configurations',
    timestamps: false,
    underscored: true,
    freezeTableName: true
  });

  return SofaConfiguration;
};
