'use strict';

module.exports = (sequelize, DataTypes, Sequelize) => {
  const FileRoleAccess = sequelize.define('FileRoleAccess', {
    "file_id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: false, primaryKey: true },
    "role_id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: false, primaryKey: true },
    "can_download": { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    "granted_at": { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.literal("CURRENT_TIMESTAMP(3)") },
    "granted_by": { type: DataTypes.BIGINT.UNSIGNED, allowNull: true }
  }, {
    tableName: 'file_role_access',
    timestamps: false,
    underscored: true,
    freezeTableName: true
  });

  return FileRoleAccess;
};
