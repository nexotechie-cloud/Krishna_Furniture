'use strict';

module.exports = (sequelize, DataTypes, Sequelize) => {
  const UserPermission = sequelize.define('UserPermission', {
    "user_id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: false, primaryKey: true },
    "permission_id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: false, primaryKey: true },
    "effect": { type: DataTypes.ENUM("ALLOW", "DENY"), allowNull: false },
    "updated_at": { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.literal("CURRENT_TIMESTAMP(3)") },
    "updated_by": { type: DataTypes.BIGINT.UNSIGNED, allowNull: true }
  }, {
    tableName: 'user_permissions',
    timestamps: false,
    underscored: true,
    freezeTableName: true
  });

  return UserPermission;
};
