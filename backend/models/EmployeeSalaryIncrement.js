'use strict';

module.exports = (sequelize, DataTypes, Sequelize) => sequelize.define('EmployeeSalaryIncrement', {
  id: { type: DataTypes.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true, allowNull: false },
  employee_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
  previous_salary: { type: DataTypes.DECIMAL(12, 2), allowNull: false },
  increment_percentage: { type: DataTypes.DECIMAL(7, 3), allowNull: false },
  increment_amount: { type: DataTypes.DECIMAL(12, 2), allowNull: false },
  revised_salary: { type: DataTypes.DECIMAL(12, 2), allowNull: false },
  salary_frequency: { type: DataTypes.ENUM('MONTHLY', 'YEARLY', 'DAILY'), allowNull: false, defaultValue: 'MONTHLY' },
  effective_date: { type: DataTypes.DATEONLY, allowNull: false },
  reason: { type: DataTypes.STRING(500), allowNull: false },
  updated_by: { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
  created_at: { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP(3)') },
  updated_at: { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP(3)') }
}, { tableName: 'employee_salary_increments', timestamps: false, underscored: true, freezeTableName: true });
