'use strict';

module.exports = (sequelize, DataTypes, Sequelize) => {
  const SofaImage = sequelize.define('SofaImage', {
    "id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: false, primaryKey: true, autoIncrement: true },
    "sofa_model_id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    "color_id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    "file_id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    "is_primary": { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    "sort_order": { type: DataTypes.SMALLINT.UNSIGNED, allowNull: false, defaultValue: 0 },
    "created_at": { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.literal("CURRENT_TIMESTAMP(3)") }
  }, {
    tableName: 'sofa_images',
    timestamps: false,
    underscored: true,
    freezeTableName: true
  });

  return SofaImage;
};
