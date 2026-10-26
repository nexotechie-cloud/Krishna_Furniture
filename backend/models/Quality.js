'use strict';

module.exports = (sequelize, DataTypes, Sequelize) => {
  const Quality = sequelize.define('Quality', {
    "id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: false, primaryKey: true, autoIncrement: true },
    "name": { type: DataTypes.STRING(80), allowNull: false, unique: true },
    "rank_order": { type: DataTypes.SMALLINT.UNSIGNED, allowNull: false },
    "is_active": { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    "created_at": { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.literal("CURRENT_TIMESTAMP(3)") },
    "updated_at": { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.literal("CURRENT_TIMESTAMP(3)") }
  }, {
    tableName: 'qualities',
    timestamps: false,
    underscored: true,
    freezeTableName: true
  });

  return Quality;
};
