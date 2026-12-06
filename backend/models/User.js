'use strict';

module.exports = (sequelize, DataTypes, Sequelize) => {
  const User = sequelize.define('User', {
    "id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: false, primaryKey: true, autoIncrement: true },
    "username": { type: DataTypes.STRING(100), allowNull: true },
    "email": { type: DataTypes.STRING(254), allowNull: true },
    "phone": { type: DataTypes.STRING(20), allowNull: true },
    "phone_number": { type: DataTypes.VIRTUAL, get() { return this.getDataValue('phone'); }, set(value) { this.setDataValue('phone', value); } },
    "password_hash": { type: DataTypes.STRING(255), allowNull: true },
    "first_name": { type: DataTypes.STRING(100), allowNull: false },
    "last_name": { type: DataTypes.STRING(100), allowNull: true },
    "avatar_file_id": { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    "is_active": { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    "email_verified_at": { type: DataTypes.DATE, allowNull: true },
    "last_login_at": { type: DataTypes.DATE, allowNull: true },
    "failed_login_count": { type: DataTypes.INTEGER.UNSIGNED, allowNull: false, defaultValue: 0 },
    "locked_until": { type: DataTypes.DATE, allowNull: true },
    "created_at": { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.literal("CURRENT_TIMESTAMP(3)") },
    "updated_at": { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.literal("CURRENT_TIMESTAMP(3)") },
    "deleted_at": { type: DataTypes.DATE, allowNull: true }
  }, {
    tableName: 'users',
    timestamps: false,
    underscored: true,
    freezeTableName: true
  });

  return User;
};
