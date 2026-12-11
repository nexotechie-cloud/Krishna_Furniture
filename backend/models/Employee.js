'use strict';

module.exports = (sequelize, DataTypes, Sequelize) => sequelize.define('Employee', {
  id: { type: DataTypes.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true, allowNull: false },
  user_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: true, unique: true },
  employee_no: { type: DataTypes.STRING(30), allowNull: false, unique: true },
  first_name: { type: DataTypes.STRING(100), allowNull: false },
  last_name: { type: DataTypes.STRING(100), allowNull: true },
  email: { type: DataTypes.STRING(254), allowNull: true },
  phone: { type: DataTypes.STRING(20), allowNull: true },
  photo_url: { type: DataTypes.STRING(500), allowNull: true },
  department: { type: DataTypes.STRING(100), allowNull: false },
  designation: { type: DataTypes.STRING(100), allowNull: false },
  employment_status: { type: DataTypes.ENUM('ACTIVE', 'INACTIVE'), allowNull: false, defaultValue: 'ACTIVE' },
  salary_frequency: { type: DataTypes.ENUM('MONTHLY', 'YEARLY', 'DAILY'), allowNull: false, defaultValue: 'MONTHLY' },
  current_salary: { type: DataTypes.DECIMAL(12, 2), allowNull: false },
  joined_on: { type: DataTypes.DATEONLY, allowNull: true },
  salary_effective_from: { type: DataTypes.DATEONLY, allowNull: true },
  created_at: { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP(3)') },
  updated_at: { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP(3)') },
  deleted_at: { type: DataTypes.DATE, allowNull: true }
}, { tableName: 'employees', timestamps: false, underscored: true, freezeTableName: true });
