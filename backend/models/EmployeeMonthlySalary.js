'use strict';

module.exports = (sequelize, DataTypes, Sequelize) => sequelize.define('EmployeeMonthlySalary', {
  id: { type: DataTypes.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true, allowNull: false },
  employee_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
  salary_month: { type: DataTypes.DATEONLY, allowNull: false },
  working_days: { type: DataTypes.DECIMAL(6, 2), allowNull: false, defaultValue: 0 },
  present_days: { type: DataTypes.DECIMAL(6, 2), allowNull: false, defaultValue: 0 },
  half_days: { type: DataTypes.DECIMAL(6, 2), allowNull: false, defaultValue: 0 },
  paid_leave_days: { type: DataTypes.DECIMAL(6, 2), allowNull: false, defaultValue: 0 },
  unpaid_leave_days: { type: DataTypes.DECIMAL(6, 2), allowNull: false, defaultValue: 0 },
  absent_days: { type: DataTypes.DECIMAL(6, 2), allowNull: false, defaultValue: 0 },
  overtime_amount: { type: DataTypes.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
  gross_earnings: { type: DataTypes.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
  deductions: { type: DataTypes.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
  net_salary: { type: DataTypes.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
  status: { type: DataTypes.ENUM('IN_PROGRESS', 'PENDING_REVIEW', 'APPROVED', 'PAID'), allowNull: false, defaultValue: 'IN_PROGRESS' },
  calculated_at: { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP(3)') },
  status_updated_at: { type: DataTypes.DATE, allowNull: true },
  paid_at: { type: DataTypes.DATE, allowNull: true },
  notes: { type: DataTypes.STRING(500), allowNull: true },
  created_at: { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP(3)') },
  updated_at: { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP(3)') }
}, { tableName: 'employee_monthly_salaries', timestamps: false, underscored: true, freezeTableName: true });
