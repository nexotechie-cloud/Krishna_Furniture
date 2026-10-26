'use strict';

module.exports = (sequelize, DataTypes, Sequelize) => {
  const SiteBanner = sequelize.define('SiteBanner', {
    "id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: false, primaryKey: true, autoIncrement: true },
    "title": { type: DataTypes.STRING(150), allowNull: false },
    "subtitle": { type: DataTypes.STRING(255), allowNull: true },
    "image_file_id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    "link_url": { type: DataTypes.STRING(300), allowNull: true },
    "placement": { type: DataTypes.ENUM("HOME_HERO", "HOME_STRIP", "SOFA_PAGE", "MATTRESS_PAGE"), allowNull: false },
    "sort_order": { type: DataTypes.SMALLINT.UNSIGNED, allowNull: false, defaultValue: 0 },
    "starts_at": { type: DataTypes.DATE, allowNull: true },
    "ends_at": { type: DataTypes.DATE, allowNull: true },
    "is_active": { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    "created_by": { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    "created_at": { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.literal("CURRENT_TIMESTAMP(3)") },
    "updated_at": { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.literal("CURRENT_TIMESTAMP(3)") }
  }, {
    tableName: 'site_banners',
    timestamps: false,
    underscored: true,
    freezeTableName: true
  });

  return SiteBanner;
};
