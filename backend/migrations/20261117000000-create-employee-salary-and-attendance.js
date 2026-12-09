'use strict';

const { createTableIfMissing, addIndexIfMissing, addConstraintIfMissing } = require('../migration-utils');

module.exports = {
  async up(queryInterface, Sequelize) {
    await createTableIfMissing(queryInterface, 'employees', {
      id: { type: Sequelize.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true, allowNull: false },
      user_id: { type: Sequelize.BIGINT.UNSIGNED, allowNull: true, unique: true, references: { model: 'users', key: 'id' }, onUpdate: 'CASCADE', onDelete: 'SET NULL' },
      employee_no: { type: Sequelize.STRING(30), allowNull: false, unique: true },
      first_name: { type: Sequelize.STRING(100), allowNull: false },
      last_name: { type: Sequelize.STRING(100), allowNull: true },
      email: { type: Sequelize.STRING(254), allowNull: true },
      phone: { type: Sequelize.STRING(20), allowNull: true },
      department: { type: Sequelize.STRING(100), allowNull: false },
      designation: { type: Sequelize.STRING(100), allowNull: false },
      employment_status: { type: Sequelize.ENUM('ACTIVE', 'INACTIVE'), allowNull: false, defaultValue: 'ACTIVE' },
      salary_frequency: { type: Sequelize.ENUM('MONTHLY'), allowNull: false, defaultValue: 'MONTHLY' },
      current_salary: { type: Sequelize.DECIMAL(12, 2), allowNull: false },
      joined_on: { type: Sequelize.DATEONLY, allowNull: true },
      created_at: { type: Sequelize.DATE(3), allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP(3)') },
      updated_at: { type: Sequelize.DATE(3), allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP(3)') },
      deleted_at: { type: Sequelize.DATE(3), allowNull: true }
    });
    await addIndexIfMissing(queryInterface, 'employees', ['employment_status', 'deleted_at'], { name: 'idx_employees_status_deleted' });

    await createTableIfMissing(queryInterface, 'employee_attendance', {
      id: { type: Sequelize.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true, allowNull: false },
      employee_id: { type: Sequelize.BIGINT.UNSIGNED, allowNull: false, references: { model: 'employees', key: 'id' }, onUpdate: 'CASCADE', onDelete: 'CASCADE' },
      attendance_date: { type: Sequelize.DATEONLY, allowNull: false },
      status: { type: Sequelize.ENUM('PRESENT', 'HALF_DAY', 'PAID_LEAVE', 'UNPAID_LEAVE', 'ABSENT'), allowNull: false },
      approval_status: { type: Sequelize.ENUM('PENDING', 'APPROVED', 'REJECTED'), allowNull: false, defaultValue: 'PENDING' },
      overtime_amount: { type: Sequelize.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
      deduction_amount: { type: Sequelize.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
      remarks: { type: Sequelize.STRING(255), allowNull: true },
      approved_by: { type: Sequelize.BIGINT.UNSIGNED, allowNull: true, references: { model: 'users', key: 'id' }, onUpdate: 'CASCADE', onDelete: 'SET NULL' },
      approved_at: { type: Sequelize.DATE(3), allowNull: true },
      created_at: { type: Sequelize.DATE(3), allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP(3)') },
      updated_at: { type: Sequelize.DATE(3), allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP(3)') }
    });
    await addConstraintIfMissing(queryInterface, 'employee_attendance', { fields: ['employee_id', 'attendance_date'], type: 'unique', name: 'uq_employee_attendance_day' });
    await addIndexIfMissing(queryInterface, 'employee_attendance', ['attendance_date', 'approval_status'], { name: 'idx_employee_attendance_date_approval' });

    await createTableIfMissing(queryInterface, 'employee_salary_increments', {
      id: { type: Sequelize.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true, allowNull: false },
      employee_id: { type: Sequelize.BIGINT.UNSIGNED, allowNull: false, references: { model: 'employees', key: 'id' }, onUpdate: 'CASCADE', onDelete: 'CASCADE' },
      previous_salary: { type: Sequelize.DECIMAL(12, 2), allowNull: false },
      increment_percentage: { type: Sequelize.DECIMAL(7, 3), allowNull: false },
      increment_amount: { type: Sequelize.DECIMAL(12, 2), allowNull: false },
      revised_salary: { type: Sequelize.DECIMAL(12, 2), allowNull: false },
      salary_frequency: { type: Sequelize.ENUM('MONTHLY'), allowNull: false, defaultValue: 'MONTHLY' },
      effective_date: { type: Sequelize.DATEONLY, allowNull: false },
      reason: { type: Sequelize.STRING(500), allowNull: false },
      updated_by: { type: Sequelize.BIGINT.UNSIGNED, allowNull: true, references: { model: 'users', key: 'id' }, onUpdate: 'CASCADE', onDelete: 'SET NULL' },
      created_at: { type: Sequelize.DATE(3), allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP(3)') },
      updated_at: { type: Sequelize.DATE(3), allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP(3)') }
    });
    await addConstraintIfMissing(queryInterface, 'employee_salary_increments', { fields: ['employee_id', 'effective_date'], type: 'unique', name: 'uq_salary_increment_employee_effective_date' });

    await createTableIfMissing(queryInterface, 'employee_monthly_salaries', {
      id: { type: Sequelize.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true, allowNull: false },
      employee_id: { type: Sequelize.BIGINT.UNSIGNED, allowNull: false, references: { model: 'employees', key: 'id' }, onUpdate: 'CASCADE', onDelete: 'RESTRICT' },
      salary_month: { type: Sequelize.DATEONLY, allowNull: false },
      working_days: { type: Sequelize.DECIMAL(6, 2), allowNull: false, defaultValue: 0 },
      present_days: { type: Sequelize.DECIMAL(6, 2), allowNull: false, defaultValue: 0 },
      half_days: { type: Sequelize.DECIMAL(6, 2), allowNull: false, defaultValue: 0 },
      paid_leave_days: { type: Sequelize.DECIMAL(6, 2), allowNull: false, defaultValue: 0 },
      unpaid_leave_days: { type: Sequelize.DECIMAL(6, 2), allowNull: false, defaultValue: 0 },
      absent_days: { type: Sequelize.DECIMAL(6, 2), allowNull: false, defaultValue: 0 },
      overtime_amount: { type: Sequelize.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
      gross_earnings: { type: Sequelize.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
      deductions: { type: Sequelize.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
      net_salary: { type: Sequelize.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
      status: { type: Sequelize.ENUM('IN_PROGRESS', 'PENDING_REVIEW', 'APPROVED', 'PAID'), allowNull: false, defaultValue: 'IN_PROGRESS' },
      calculated_at: { type: Sequelize.DATE(3), allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP(3)') },
      status_updated_at: { type: Sequelize.DATE(3), allowNull: true },
      paid_at: { type: Sequelize.DATE(3), allowNull: true },
      notes: { type: Sequelize.STRING(500), allowNull: true },
      created_at: { type: Sequelize.DATE(3), allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP(3)') },
      updated_at: { type: Sequelize.DATE(3), allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP(3)') }
    });
    await addConstraintIfMissing(queryInterface, 'employee_monthly_salaries', { fields: ['employee_id', 'salary_month'], type: 'unique', name: 'uq_employee_salary_month' });
    await addIndexIfMissing(queryInterface, 'employee_monthly_salaries', ['salary_month', 'status'], { name: 'idx_monthly_salary_month_status' });
  },

  async down() {
    throw new Error('This schema migration is irreversible in production; tables and data are not dropped.');
  }
};
