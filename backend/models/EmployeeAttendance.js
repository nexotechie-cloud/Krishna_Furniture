'use strict';

module.exports = (sequelize, DataTypes, Sequelize) => sequelize.define('EmployeeAttendance', {
  id: { type: DataTypes.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true, allowNull: false },
  employee_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
  attendance_date: { type: DataTypes.DATEONLY, allowNull: false },
  status: { type: DataTypes.ENUM('PRESENT', 'HALF_DAY', 'PAID_LEAVE', 'UNPAID_LEAVE', 'ABSENT'), allowNull: false },
  approval_status: { type: DataTypes.ENUM('PENDING', 'APPROVED', 'REJECTED'), allowNull: false, defaultValue: 'PENDING' },
  overtime_amount: { type: DataTypes.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
  deduction_amount: { type: DataTypes.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
  remarks: { type: DataTypes.STRING(255), allowNull: true },
  approved_by: { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
  approved_at: { type: DataTypes.DATE, allowNull: true },
  created_at: { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP(3)') },
  updated_at: { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP(3)') }
}, { tableName: 'employee_attendance', timestamps: false, underscored: true, freezeTableName: true });
