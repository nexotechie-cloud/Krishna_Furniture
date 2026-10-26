'use strict';

module.exports = (sequelize, DataTypes, Sequelize) => {
  const RolePermission = sequelize.define('RolePermission', {
    "role_id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: false, primaryKey: true },
    "permission_id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: false, primaryKey: true },
    "granted_at": { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.literal("CURRENT_TIMESTAMP(3)") },
    "granted_by": { type: DataTypes.BIGINT.UNSIGNED, allowNull: true }
  }, {
    tableName: 'role_permissions',
    timestamps: false,
    underscored: true,
    freezeTableName: true
  });

  return RolePermission;
};
