'use strict';

module.exports = (sequelize, DataTypes, Sequelize) => {
  const ReviewImage = sequelize.define('ReviewImage', {
    "id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: false, primaryKey: true, autoIncrement: true },
    "review_id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    "file_id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    "sort_order": { type: DataTypes.SMALLINT.UNSIGNED, allowNull: false, defaultValue: 0 },
    "created_at": { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.literal("CURRENT_TIMESTAMP(3)") }
  }, {
    tableName: 'review_images',
    timestamps: false,
    underscored: true,
    freezeTableName: true
  });

  return ReviewImage;
};
