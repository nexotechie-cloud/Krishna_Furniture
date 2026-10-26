'use strict';

module.exports = (sequelize, DataTypes, Sequelize) => {
  const SofaColor = sequelize.define('SofaColor', {
    "sofa_model_id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: false, primaryKey: true },
    "color_id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: false, primaryKey: true }
  }, {
    tableName: 'sofa_colors',
    timestamps: false,
    underscored: true,
    freezeTableName: true
  });

  return SofaColor;
};
