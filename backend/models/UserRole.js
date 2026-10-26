'use strict';

module.exports = (sequelize, DataTypes, Sequelize) => {
  const UserRole = sequelize.define('UserRole', {
    "user_id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: false, primaryKey: true },
    "role_id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: false, primaryKey: true },
    "assigned_at": { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.literal("CURRENT_TIMESTAMP(3)") },
    "assigned_by": { type: DataTypes.BIGINT.UNSIGNED, allowNull: true }
  }, {
    tableName: 'user_roles',
    timestamps: false,
    underscored: true,
    freezeTableName: true
  });

  return UserRole;
};
