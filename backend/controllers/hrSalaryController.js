'use strict';

const fs = require('node:fs/promises');
const path = require('node:path');
const crypto = require('node:crypto');
const db = require('../models');
const { Op } = require('sequelize');
const { Employee, EmployeeAttendance, EmployeeMonthlySalary, EmployeeSalaryIncrement, User } = db;

const attendanceStatuses = ['PRESENT', 'HALF_DAY', 'PAID_LEAVE', 'UNPAID_LEAVE', 'ABSENT'];
const approvalStatuses = ['PENDING', 'APPROVED', 'REJECTED'];
const salaryStatuses = ['PENDING', 'PAID'];
const salaryTransitions = { PENDING: ['PENDING', 'PAID'], PAID: ['PAID', 'PENDING'] };
const salaryFrequencies = ['MONTHLY', 'YEARLY', 'DAILY'];
const employeePhotoDirectory = path.join(__dirname, '..', 'uploads', 'employees', 'images');
const validDate = (value) => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00.000Z`)) && new Date(`${value}T00:00:00.000Z`).toISOString().slice(0, 10) === value;
const validMonth = (value) => typeof value === 'string' && /^\d{4}-\d{2}$/.test(value) && Number(value.slice(5, 7)) >= 1 && Number(value.slice(5, 7)) <= 12;
const validEmployeePhotoUrl = (value) => value == null || (typeof value === 'string' && /^\/uploads\/employees\/images\/[\w.-]+$/.test(value));
const roundMoney = (value) => Math.round((Number(value) + Number.EPSILON) * 100) / 100;
const replyError = (res, error, message) => {
  console.error(`${message}:`, error);
  const status = error.status || (error.name === 'SequelizeUniqueConstraintError' ? 409 : 500);
  return res.status(status).json({ success: false, message: error.status || status === 409 ? error.message : message });
};
const paginationFor = (query) => ({
  page: Math.max(1, Number.parseInt(query.page, 10) || 1),
  pageSize: Math.min(100, Math.max(1, Number.parseInt(query.page_size, 10) || 10))
});
const dateString = (date) => date.toISOString().slice(0, 10);
const monthBounds = (month) => {
  const [year, monthNumber] = month.split('-').map(Number);
  const start = `${month}-01`;
  const end = dateString(new Date(Date.UTC(year, monthNumber, 0)));
  const today = dateString(new Date());
  return { start, end, asOf: today < end ? today : end, year, monthNumber };
};
const workingDaysInMonth = (year, monthNumber) => {
  const days = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
  let workingDays = 0;
  for (let day = 1; day <= days; day += 1) if (new Date(Date.UTC(year, monthNumber - 1, day)).getUTCDay() !== 0) workingDays += 1;
  return workingDays;
};
const fullName = (employee) => `${employee.first_name || ''} ${employee.last_name || ''}`.trim();

const rateAtDate = (employee, increments, date) => {
  if (employee.salary_effective_from && employee.salary_effective_from > date) return 0;
  const applicable = increments.filter((increment) => increment.effective_date <= date).sort((a, b) => a.effective_date.localeCompare(b.effective_date));
  if (applicable.length) return Number(applicable[applicable.length - 1].revised_salary);
  const first = [...increments].sort((a, b) => a.effective_date.localeCompare(b.effective_date))[0];
  return first ? Number(first.previous_salary) : Number(employee.current_salary);
};

const getMonthCalculation = async (employee, month, existing, transaction, requestedWorkingDays) => {
  const bounds = monthBounds(month);
  const attendance = await EmployeeAttendance.findAll({
    where: { employee_id: employee.id, attendance_date: { [Op.between]: [bounds.start, bounds.asOf] }, approval_status: 'APPROVED' },
    attributes: ['status', 'overtime_amount', 'deduction_amount'], raw: true, transaction
  });
  const increments = await EmployeeSalaryIncrement.findAll({ where: { employee_id: employee.id }, attributes: ['effective_date', 'previous_salary', 'revised_salary'], raw: true, transaction });
  const counts = { PRESENT: 0, HALF_DAY: 0, PAID_LEAVE: 0, UNPAID_LEAVE: 0, ABSENT: 0 };
  for (const row of attendance) {
    counts[row.status] += 1;
  }
  const snapshot = existing?.toJSON ? existing.toJSON() : existing;
  const savedWorkingDays = Number(snapshot?.working_days || 0);
  const isPaidSnapshot = snapshot?.status === 'PAID';
  const plannedDays = isPaidSnapshot && savedWorkingDays > 0
    ? savedWorkingDays
    : Number(requestedWorkingDays) > 0
      ? Number(requestedWorkingDays)
      : savedWorkingDays > 0 ? savedWorkingDays : workingDaysInMonth(bounds.year, bounds.monthNumber);
  const effectiveSalary = rateAtDate(employee, increments, bounds.end);
  const salaryFrequency = employee.salary_frequency || 'MONTHLY';
  const salaryRate = roundMoney(salaryFrequency === 'YEARLY' ? effectiveSalary / 12 : salaryFrequency === 'DAILY' ? effectiveSalary * plannedDays : effectiveSalary);
  const absentUnits = roundMoney(counts.ABSENT + counts.UNPAID_LEAVE + (counts.HALF_DAY * 0.5));
  const gross = roundMoney(salaryRate);
  const perDayRate = salaryFrequency === 'DAILY' ? effectiveSalary : plannedDays ? salaryRate / plannedDays : 0;
  const deductionTotal = roundMoney(perDayRate * absentUnits);
  const frozenSnapshot = isPaidSnapshot;
  const values = {
    employee_id: employee.id, salary_month: bounds.start,
    working_days: plannedDays, present_days: counts.PRESENT, half_days: counts.HALF_DAY,
    paid_leave_days: counts.PAID_LEAVE, unpaid_leave_days: counts.UNPAID_LEAVE, absent_days: absentUnits,
    overtime_amount: 0, gross_earnings: gross, deductions: deductionTotal,
    net_salary: roundMoney(Math.max(0, gross - deductionTotal)), calculated_at: new Date()
  };
  if (frozenSnapshot) {
    for (const field of ['present_days', 'half_days', 'paid_leave_days', 'unpaid_leave_days', 'absent_days', 'overtime_amount', 'gross_earnings', 'deductions', 'net_salary']) {
      values[field] = snapshot[field];
    }
  }
  return {
    ...values,
    id: snapshot?.id || null,
    status: snapshot?.status || 'PENDING',
    status_updated_at: snapshot?.status_updated_at || null,
    paid_at: snapshot?.paid_at || null,
    notes: snapshot?.notes || null,
    employee_no: employee.employee_no,
    employee_name: fullName(employee),
    email: employee.email,
    department: employee.department,
    designation: employee.designation,
    salary_frequency: employee.salary_frequency,
    monthly_salary_rate: salaryRate
  };
};

exports.listEmployees = async (req, res) => {
  try {
    const where = { deleted_at: null };
    if (req.query.active !== 'false') where.employment_status = 'ACTIVE';
    const search = String(req.query.search || '').trim();
    if (search) where[Op.or] = [
      { employee_no: { [Op.like]: `%${search}%` } }, { first_name: { [Op.like]: `%${search}%` } },
      { last_name: { [Op.like]: `%${search}%` } }, { email: { [Op.like]: `%${search}%` } }
    ];
    const employees = await Employee.findAll({ where, order: [['first_name', 'ASC'], ['last_name', 'ASC']] });
    const increments = employees.length ? await EmployeeSalaryIncrement.findAll({
      where: { employee_id: { [Op.in]: employees.map((employee) => employee.id) } },
      order: [['effective_date', 'ASC'], ['id', 'ASC']],
    }) : [];
    const incrementsByEmployee = new Map();
    for (const increment of increments) {
      const history = incrementsByEmployee.get(String(increment.employee_id)) || [];
      history.push(increment);
      incrementsByEmployee.set(String(increment.employee_id), history);
    }
    const today = dateString(new Date());
    const data = employees.map((employee) => {
      const history = incrementsByEmployee.get(String(employee.id)) || [];
      return { ...employee.toJSON(), full_name: fullName(employee), current_salary: rateAtDate(employee, history, today), has_salary_increments: history.length > 0 };
    });
    res.json({ success: true, data, filters: { departments: [...new Set(data.map((employee) => employee.department))].sort(), designations: [...new Set(data.map((employee) => employee.designation))].sort() } });
  } catch (error) { replyError(res, error, 'Failed to retrieve employees'); }
};

exports.uploadEmployeePhoto = async (req, res) => {
  try {
    const mime = String(req.headers['content-type'] || '').split(';')[0].trim().toLowerCase();
    const signatures = {
      'image/jpeg': { extension: '.jpg', valid: (buffer) => buffer.length > 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[buffer.length - 2] === 0xff && buffer[buffer.length - 1] === 0xd9 },
      'image/png': { extension: '.png', valid: (buffer) => buffer.length > 8 && buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) },
      'image/webp': { extension: '.webp', valid: (buffer) => buffer.length > 12 && buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP' },
    };
    const signature = signatures[mime];
    if (!signature || !Buffer.isBuffer(req.body) || !req.body.length || !signature.valid(req.body)) return res.status(400).json({ success: false, message: 'Upload a valid JPEG, PNG, or WebP employee photo.' });
    if (req.body.length > 5 * 1024 * 1024) return res.status(400).json({ success: false, message: 'Employee photo must be 5 MB or smaller.' });
    await fs.mkdir(employeePhotoDirectory, { recursive: true });
    const filename = `${Date.now()}-${crypto.randomBytes(8).toString('hex')}${signature.extension}`;
    await fs.writeFile(path.join(employeePhotoDirectory, filename), req.body, { flag: 'wx' });
    res.status(201).json({ success: true, data: { photo_url: `/uploads/employees/images/${filename}` } });
  } catch (error) { replyError(res, error, 'Failed to upload employee photo'); }
};

exports.createEmployee = async (req, res) => {
  try {
    const employeeNo = String(req.body.employee_no || '').trim();
    const firstName = String(req.body.first_name || '').trim();
    const department = String(req.body.department || '').trim();
    const designation = String(req.body.designation || '').trim();
    const salary = Number(req.body.current_salary);
    const salaryFrequency = String(req.body.salary_frequency || 'MONTHLY').toUpperCase();
    if (!employeeNo || !firstName || !department || !designation || !Number.isFinite(salary) || salary <= 0 || !salaryFrequencies.includes(salaryFrequency)) return res.status(400).json({ success: false, message: 'Employee number, name, department, designation, valid salary frequency, and a positive salary are required' });
    if (req.body.joined_on && !validDate(req.body.joined_on)) return res.status(400).json({ success: false, message: 'Join date must be a valid YYYY-MM-DD date' });
    if (req.body.salary_effective_from && !validDate(req.body.salary_effective_from)) return res.status(400).json({ success: false, message: 'Salary effective date must be a valid YYYY-MM-DD date' });
    if (!validEmployeePhotoUrl(req.body.photo_url)) return res.status(400).json({ success: false, message: 'Employee photo must be uploaded through the employee photo upload endpoint' });
    const employee = await Employee.create({
      user_id: req.body.user_id || null, employee_no: employeeNo, first_name: firstName,
      last_name: String(req.body.last_name || '').trim() || null, email: String(req.body.email || '').trim() || null,
      phone: String(req.body.phone || '').trim() || null, photo_url: req.body.photo_url || null, department, designation,
      employment_status: req.body.employment_status === 'INACTIVE' ? 'INACTIVE' : 'ACTIVE',
      salary_frequency: salaryFrequency, current_salary: roundMoney(salary), joined_on: req.body.joined_on || null, salary_effective_from: req.body.salary_effective_from || null
    });
    res.status(201).json({ success: true, data: { ...employee.toJSON(), full_name: fullName(employee) } });
  } catch (error) { replyError(res, error, 'Failed to create employee'); }
};

exports.getEmployee = async (req, res) => {
  try {
    const employee = await Employee.findOne({ where: { id: req.params.id, deleted_at: null } });
    if (!employee) return res.status(404).json({ success: false, message: 'Employee not found' });
    const increments = await EmployeeSalaryIncrement.findAll({ where: { employee_id: employee.id }, include: [{ model: User, as: 'UpdatedBy', attributes: ['id', 'first_name', 'last_name'], required: false }], order: [['effective_date', 'DESC'], ['id', 'DESC']] });
    const currentSalary = rateAtDate(employee, increments, dateString(new Date()));
    res.json({ success: true, data: { ...employee.toJSON(), full_name: fullName(employee), current_salary: currentSalary, previous_salary: increments[0]?.previous_salary || null, last_increment_date: increments.find((increment) => increment.effective_date <= dateString(new Date()))?.effective_date || null, increments } });
  } catch (error) { replyError(res, error, 'Failed to retrieve employee salary details'); }
};

exports.updateEmployee = async (req, res) => {
  try {
    const employee = await Employee.findOne({ where: { id: req.params.id, deleted_at: null } });
    if (!employee) return res.status(404).json({ success: false, message: 'Employee not found' });
    const allowed = ['employee_no', 'first_name', 'last_name', 'email', 'phone', 'photo_url', 'department', 'designation', 'employment_status', 'joined_on', 'salary_effective_from'];
    const updates = {};
    for (const field of allowed) if (req.body[field] !== undefined) updates[field] = typeof req.body[field] === 'string' ? req.body[field].trim() : req.body[field];
    if (req.body.current_salary !== undefined) {
      const salary = Number(req.body.current_salary);
      if (!Number.isFinite(salary) || salary <= 0) return res.status(400).json({ success: false, message: 'Monthly salary must be a positive amount' });
      const hasIncrements = await EmployeeSalaryIncrement.count({ where: { employee_id: employee.id } });
      if (hasIncrements) return res.status(400).json({ success: false, message: 'This employee has salary increment history. Add a dated increment to change the salary without rewriting that history.' });
      updates.current_salary = roundMoney(salary);
    }
    if (req.body.salary_frequency !== undefined) {
      const frequency = String(req.body.salary_frequency).toUpperCase();
      if (!salaryFrequencies.includes(frequency)) return res.status(400).json({ success: false, message: 'Choose Monthly, Yearly, or Daily salary frequency' });
      if (frequency !== employee.salary_frequency && await EmployeeSalaryIncrement.count({ where: { employee_id: employee.id } })) return res.status(400).json({ success: false, message: 'Salary frequency cannot change after increment history exists. Add an effective-dated increment instead.' });
      updates.salary_frequency = frequency;
    }
    if (updates.salary_effective_from && !validDate(updates.salary_effective_from)) return res.status(400).json({ success: false, message: 'Salary effective date must be a valid YYYY-MM-DD date' });
    if (updates.salary_effective_from !== undefined && updates.salary_effective_from !== employee.salary_effective_from && await EmployeeSalaryIncrement.count({ where: { employee_id: employee.id } })) return res.status(400).json({ success: false, message: 'Salary effective date cannot change after increment history exists.' });
    for (const field of ['employee_no', 'first_name', 'department', 'designation']) {
      if (updates[field] !== undefined && !updates[field]) return res.status(400).json({ success: false, message: `${field.replaceAll('_', ' ')} is required` });
    }
    if (updates.photo_url !== undefined && !validEmployeePhotoUrl(updates.photo_url)) return res.status(400).json({ success: false, message: 'Employee photo must be uploaded through the employee photo upload endpoint' });
    if (updates.joined_on && !validDate(updates.joined_on)) return res.status(400).json({ success: false, message: 'Join date must be a valid YYYY-MM-DD date' });
    if (updates.employment_status && !['ACTIVE', 'INACTIVE'].includes(updates.employment_status)) return res.status(400).json({ success: false, message: 'Invalid employment status' });
    await employee.update(updates);
    res.json({ success: true, data: { ...employee.toJSON(), full_name: fullName(employee) } });
  } catch (error) { replyError(res, error, 'Failed to update employee'); }
};

exports.archiveEmployee = async (req, res) => {
  try {
    const employee = await Employee.findOne({ where: { id: req.params.id, deleted_at: null } });
    if (!employee) return res.status(404).json({ success: false, message: 'Employee not found' });
    await employee.update({ employment_status: 'INACTIVE', deleted_at: new Date() });
    res.json({ success: true, message: 'Employee archived' });
  } catch (error) { replyError(res, error, 'Failed to archive employee'); }
};

exports.listIncrements = async (req, res) => {
  try {
    const employee = await Employee.findOne({ where: { id: req.params.id, deleted_at: null } });
    if (!employee) return res.status(404).json({ success: false, message: 'Employee not found' });
    const increments = await EmployeeSalaryIncrement.findAll({ where: { employee_id: employee.id }, include: [{ model: User, as: 'UpdatedBy', attributes: ['id', 'first_name', 'last_name'], required: false }], order: [['effective_date', 'DESC'], ['id', 'DESC']] });
    res.json({ success: true, data: increments });
  } catch (error) { replyError(res, error, 'Failed to retrieve salary increment history'); }
};

const validateIncrement = (body) => {
  const effectiveDate = String(body.effective_date || '');
  const percentage = Number(body.increment_percentage);
  const reason = String(body.reason || '').trim();
  if (!validDate(effectiveDate) || !Number.isFinite(percentage) || percentage <= 0 || percentage > 1000 || !reason) throw Object.assign(new Error('Enter a valid effective date, increment percentage, and reason'), { status: 400 });
  return { effectiveDate, percentage, reason };
};

const recalculateIncrementChain = async (employee, transaction) => {
  const increments = await EmployeeSalaryIncrement.findAll({
    where: { employee_id: employee.id },
    order: [['effective_date', 'ASC'], ['id', 'ASC']],
    transaction,
    lock: transaction.LOCK.UPDATE
  });
  let previousSalary = Number(employee.current_salary);
  for (const increment of increments) {
    const percentage = Number(increment.increment_percentage);
    const amount = roundMoney(previousSalary * percentage / 100);
    previousSalary = roundMoney(previousSalary + amount);
    await increment.update({ previous_salary: roundMoney(previousSalary - amount), increment_amount: amount, revised_salary: previousSalary }, { transaction });
  }
};

exports.createIncrement = async (req, res) => {
  const transaction = await db.sequelize.transaction();
  try {
    const employee = await Employee.findOne({ where: { id: req.params.id, deleted_at: null } });
    if (!employee) { await transaction.rollback(); return res.status(404).json({ success: false, message: 'Employee not found' }); }
    const { effectiveDate, percentage, reason } = validateIncrement(req.body);
    if (employee.salary_effective_from && effectiveDate < employee.salary_effective_from) { await transaction.rollback(); return res.status(400).json({ success: false, message: 'An increment cannot take effect before the employee salary effective date' }); }
    const duplicateDate = await EmployeeSalaryIncrement.findOne({ where: { employee_id: employee.id, effective_date: effectiveDate }, transaction });
    if (duplicateDate) { await transaction.rollback(); return res.status(400).json({ success: false, message: 'An employee can have only one salary increment per effective date' }); }
    const preceding = await EmployeeSalaryIncrement.findOne({ where: { employee_id: employee.id, effective_date: { [Op.lt]: effectiveDate } }, order: [['effective_date', 'DESC'], ['id', 'DESC']], transaction });
    const previousSalary = preceding ? Number(preceding.revised_salary) : Number(employee.current_salary);
    const incrementAmount = roundMoney(previousSalary * percentage / 100);
    const increment = await EmployeeSalaryIncrement.create({ employee_id: employee.id, previous_salary: previousSalary, increment_percentage: percentage, increment_amount: incrementAmount, revised_salary: roundMoney(previousSalary + incrementAmount), salary_frequency: employee.salary_frequency || 'MONTHLY', effective_date: effectiveDate, reason, updated_by: req.user?.id || null }, { transaction });
    await recalculateIncrementChain(employee, transaction);
    await transaction.commit();
    res.status(201).json({ success: true, data: increment });
  } catch (error) { if (!transaction.finished) await transaction.rollback(); replyError(res, error, 'Failed to save salary increment'); }
};

exports.updateIncrement = async (req, res) => {
  const transaction = await db.sequelize.transaction();
  try {
    const increment = await EmployeeSalaryIncrement.findOne({ where: { id: req.params.incrementId, employee_id: req.params.id }, transaction, lock: transaction.LOCK.UPDATE });
    if (!increment) { await transaction.rollback(); return res.status(404).json({ success: false, message: 'Salary increment not found' }); }
    const { effectiveDate, percentage, reason } = validateIncrement(req.body);
    const duplicateDate = await EmployeeSalaryIncrement.findOne({ where: { employee_id: req.params.id, effective_date: effectiveDate, id: { [Op.ne]: increment.id } }, transaction });
    if (duplicateDate) { await transaction.rollback(); return res.status(400).json({ success: false, message: 'An employee can have only one salary increment per effective date' }); }
    await increment.update({ effective_date: effectiveDate, increment_percentage: percentage, reason, updated_by: req.user?.id || null }, { transaction });
    const employee = await Employee.findByPk(req.params.id, { transaction });
    if (employee.salary_effective_from && effectiveDate < employee.salary_effective_from) { await transaction.rollback(); return res.status(400).json({ success: false, message: 'An increment cannot take effect before the employee salary effective date' }); }
    await recalculateIncrementChain(employee, transaction);
    await transaction.commit();
    res.json({ success: true, data: increment });
  } catch (error) { if (!transaction.finished) await transaction.rollback(); replyError(res, error, 'Failed to update salary increment'); }
};

exports.deleteIncrement = async (req, res) => {
  const transaction = await db.sequelize.transaction();
  try {
    const increment = await EmployeeSalaryIncrement.findOne({ where: { id: req.params.incrementId, employee_id: req.params.id }, transaction, lock: transaction.LOCK.UPDATE });
    if (!increment) { await transaction.rollback(); return res.status(404).json({ success: false, message: 'Salary increment not found' }); }
    await increment.destroy({ transaction });
    const employee = await Employee.findByPk(req.params.id, { transaction });
    await recalculateIncrementChain(employee, transaction);
    await transaction.commit();
    res.json({ success: true, message: 'Salary increment deleted' });
  } catch (error) { if (!transaction.finished) await transaction.rollback(); replyError(res, error, 'Failed to delete salary increment'); }
};

exports.listAttendance = async (req, res) => {
  try {
    const where = {};
    if (req.query.employee_id) where.employee_id = req.query.employee_id;
    if (req.query.month && validMonth(String(req.query.month))) {
      const { start, end } = monthBounds(String(req.query.month));
      where.attendance_date = { [Op.between]: [start, end] };
    }
    if (req.query.approval_status && approvalStatuses.includes(req.query.approval_status)) where.approval_status = req.query.approval_status;
    const records = await EmployeeAttendance.findAll({ where, include: [{ model: Employee, as: 'EmployeeId', attributes: ['id', 'employee_no', 'first_name', 'last_name'], required: true }], order: [['attendance_date', 'DESC'], ['id', 'DESC']] });
    res.json({ success: true, data: records });
  } catch (error) { replyError(res, error, 'Failed to retrieve attendance records'); }
};

exports.createAttendance = async (req, res) => {
  try {
    const employee = await Employee.findOne({ where: { id: req.body.employee_id, deleted_at: null } });
    if (!employee) return res.status(404).json({ success: false, message: 'Employee not found' });
    const attendanceDate = String(req.body.attendance_date || '');
    const status = String(req.body.status || '').toUpperCase();
    const approvalStatus = String(req.body.approval_status || 'PENDING').toUpperCase();
    const overtimeAmount = Number(req.body.overtime_amount || 0);
    const deductionAmount = Number(req.body.deduction_amount || 0);
    if (!validDate(attendanceDate) || !attendanceStatuses.includes(status) || !approvalStatuses.includes(approvalStatus) || !Number.isFinite(overtimeAmount) || overtimeAmount < 0 || !Number.isFinite(deductionAmount) || deductionAmount < 0) return res.status(400).json({ success: false, message: 'Enter a valid date, attendance status, approval status, and non-negative amounts' });
    const record = await EmployeeAttendance.create({ employee_id: employee.id, attendance_date: attendanceDate, status, approval_status: approvalStatus, overtime_amount: roundMoney(overtimeAmount), deduction_amount: roundMoney(deductionAmount), remarks: String(req.body.remarks || '').trim() || null, approved_by: approvalStatus === 'APPROVED' ? (req.user?.id || null) : null, approved_at: approvalStatus === 'APPROVED' ? new Date() : null });
    res.status(201).json({ success: true, data: record });
  } catch (error) { replyError(res, error, 'Failed to save attendance'); }
};

exports.updateAttendance = async (req, res) => {
  try {
    const record = await EmployeeAttendance.findByPk(req.params.attendanceId);
    if (!record) return res.status(404).json({ success: false, message: 'Attendance record not found' });
    const updates = {};
    if (req.body.attendance_date !== undefined) {
      if (!validDate(req.body.attendance_date)) return res.status(400).json({ success: false, message: 'Attendance date must be a valid YYYY-MM-DD date' });
      updates.attendance_date = req.body.attendance_date;
    }
    if (req.body.status !== undefined) {
      updates.status = String(req.body.status).toUpperCase();
      if (!attendanceStatuses.includes(updates.status)) return res.status(400).json({ success: false, message: 'Invalid attendance status' });
    }
    if (req.body.approval_status !== undefined) {
      updates.approval_status = String(req.body.approval_status).toUpperCase();
      if (!approvalStatuses.includes(updates.approval_status)) return res.status(400).json({ success: false, message: 'Invalid attendance approval status' });
      updates.approved_by = updates.approval_status === 'APPROVED' ? (req.user?.id || null) : null;
      updates.approved_at = updates.approval_status === 'APPROVED' ? new Date() : null;
    }
    for (const field of ['overtime_amount', 'deduction_amount']) if (req.body[field] !== undefined) {
      const amount = Number(req.body[field]);
      if (!Number.isFinite(amount) || amount < 0) return res.status(400).json({ success: false, message: `${field.replace('_', ' ')} must be zero or greater` });
      updates[field] = roundMoney(amount);
    }
    if (req.body.remarks !== undefined) updates.remarks = String(req.body.remarks).trim() || null;
    await record.update(updates);
    res.json({ success: true, data: record });
  } catch (error) { replyError(res, error, 'Failed to update attendance'); }
};

exports.deleteAttendance = async (req, res) => {
  try {
    const record = await EmployeeAttendance.findByPk(req.params.attendanceId);
    if (!record) return res.status(404).json({ success: false, message: 'Attendance record not found' });
    await record.destroy();
    res.json({ success: true, message: 'Attendance record deleted' });
  } catch (error) { replyError(res, error, 'Failed to delete attendance'); }
};

const salaryRowsForMonth = async (month, requestedWorkingDays) => {
  const employees = await Employee.findAll({ where: { deleted_at: null, employment_status: 'ACTIVE' }, order: [['first_name', 'ASC'], ['last_name', 'ASC']] });
  const snapshots = await EmployeeMonthlySalary.findAll({ where: { salary_month: `${month}-01` } });
  const snapshotMap = new Map(snapshots.map((record) => [String(record.employee_id), record]));
  return Promise.all(employees.map((employee) => getMonthCalculation(employee, month, snapshotMap.get(String(employee.id)), undefined, requestedWorkingDays)));
};

const filterSalaryRows = (rows, query) => {
  const search = String(query.search || '').trim().toLowerCase();
  return rows.filter((row) => (!query.department || row.department === query.department)
    && (!query.designation || row.designation === query.designation)
    && (!query.employee_id || String(row.employee_id) === String(query.employee_id))
    && (!query.status || row.status === query.status)
    && (!search || `${row.employee_no} ${row.employee_name} ${row.department} ${row.designation}`.toLowerCase().includes(search)));
};

exports.listSalaries = async (req, res) => {
  try {
    const month = String(req.query.month || new Date().toISOString().slice(0, 7));
    if (!validMonth(month)) return res.status(400).json({ success: false, message: 'Salary month must use YYYY-MM format' });
    const requestedWorkingDays = req.query.working_days === undefined ? undefined : Number(req.query.working_days);
    if (requestedWorkingDays !== undefined && (!Number.isInteger(requestedWorkingDays) || requestedWorkingDays < 1 || requestedWorkingDays > 31)) return res.status(400).json({ success: false, message: 'Working days must be a whole number from 1 to 31' });
    const rows = await salaryRowsForMonth(month, requestedWorkingDays);
    const filtered = filterSalaryRows(rows, req.query);
    const { page, pageSize } = paginationFor(req.query);
    const data = filtered.slice((page - 1) * pageSize, page * pageSize);
    const departments = [...new Set(rows.map((row) => row.department))].sort();
    const designations = [...new Set(rows.map((row) => row.designation))].sort();
    res.json({ success: true, data, filters: { departments, designations }, pagination: { page, page_size: pageSize, total: filtered.length, pages: Math.ceil(filtered.length / pageSize) } });
  } catch (error) { replyError(res, error, 'Failed to calculate employee salaries'); }
};

exports.exportSalaries = async (req, res) => {
  try {
    const month = String(req.query.month || '');
    if (!validMonth(month)) return res.status(400).json({ success: false, message: 'Salary month must use YYYY-MM format' });
    const requestedWorkingDays = req.query.working_days === undefined ? undefined : Number(req.query.working_days);
    if (requestedWorkingDays !== undefined && (!Number.isInteger(requestedWorkingDays) || requestedWorkingDays < 1 || requestedWorkingDays > 31)) return res.status(400).json({ success: false, message: 'Working days must be a whole number from 1 to 31' });
    const rows = filterSalaryRows(await salaryRowsForMonth(month, requestedWorkingDays), req.query);
    const workbook = require('../utils/xlsxWorkbook').buildSalaryWorkbook(rows, month);
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="employee-salaries-${month}.xlsx"`);
    res.send(workbook);
  } catch (error) { replyError(res, error, 'Failed to export employee salaries'); }
};

exports.accrueSalaries = async (req, res) => {
  const month = String(req.body.month || '');
  if (!validMonth(month)) return res.status(400).json({ success: false, message: 'Salary month must use YYYY-MM format' });
  const requestedWorkingDays = Number(req.body.working_days);
  if (!Number.isInteger(requestedWorkingDays) || requestedWorkingDays < 1 || requestedWorkingDays > 31) return res.status(400).json({ success: false, message: 'Working days must be a whole number from 1 to 31' });
  const transaction = await db.sequelize.transaction();
  try {
    const employees = await Employee.findAll({ where: { deleted_at: null, employment_status: 'ACTIVE' }, order: [['id', 'ASC']], transaction, lock: transaction.LOCK.UPDATE });
    let calculated = 0;
    let unchanged = 0;
    for (const employee of employees) {
      const existing = await EmployeeMonthlySalary.findOne({ where: { employee_id: employee.id, salary_month: `${month}-01` }, transaction, lock: transaction.LOCK.UPDATE });
      if (existing && existing.status === 'PAID') { unchanged += 1; continue; }
      if (existing) await existing.update({ working_days: requestedWorkingDays }, { transaction });
      const calculation = await getMonthCalculation(employee, month, existing, transaction, requestedWorkingDays);
      const { id, status, status_updated_at, paid_at, notes, employee_no, employee_name, email, department, designation, salary_frequency, monthly_salary_rate, ...values } = calculation;
      if (existing) await existing.update({ ...values, status: salaryStatuses.includes(existing.status) ? existing.status : 'PENDING', calculated_at: new Date() }, { transaction });
      else await EmployeeMonthlySalary.create({ ...values, status: 'PENDING' }, { transaction });
      calculated += 1;
    }
    await transaction.commit();
    res.json({ success: true, message: `${calculated} salary records calculated${unchanged ? `; ${unchanged} paid records were preserved` : ''}`, data: { calculated, unchanged } });
  } catch (error) { if (!transaction.finished) await transaction.rollback(); replyError(res, error, 'Failed to save monthly salary accrual'); }
};

exports.updateSalaryStatus = async (req, res) => {
  try {
    const record = await EmployeeMonthlySalary.findByPk(req.params.salaryId);
    if (!record) return res.status(404).json({ success: false, message: 'Salary accrual not found. Recalculate this month first.' });
    const status = String(req.body.status || '').toUpperCase();
    if (!salaryStatuses.includes(status)) return res.status(400).json({ success: false, message: 'Invalid salary status' });
    const currentStatus = salaryStatuses.includes(record.status) ? record.status : 'PENDING';
    if (!(salaryTransitions[currentStatus] || []).includes(status)) return res.status(400).json({ success: false, message: `Salary cannot move from ${currentStatus.replaceAll('_', ' ')} to ${status.replaceAll('_', ' ')}` });
    await record.update({ status, status_updated_at: new Date(), paid_at: status === 'PAID' ? (record.paid_at || new Date()) : null, notes: req.body.notes !== undefined ? String(req.body.notes).trim().slice(0, 500) || null : record.notes });
    res.json({ success: true, data: record });
  } catch (error) { replyError(res, error, 'Failed to update salary status'); }
};

exports.getSalary = async (req, res) => {
  try {
    const record = await EmployeeMonthlySalary.findByPk(req.params.salaryId, { include: [{ model: Employee, as: 'EmployeeId', required: true }] });
    if (!record) return res.status(404).json({ success: false, message: 'Salary accrual not found' });
    const attendance = await EmployeeAttendance.findAll({ where: { employee_id: record.employee_id, attendance_date: { [Op.between]: [record.salary_month, monthBounds(record.salary_month.slice(0, 7)).asOf] }, approval_status: 'APPROVED' }, order: [['attendance_date', 'ASC']] });
    res.json({ success: true, data: { ...record.toJSON(), Attendance: attendance } });
  } catch (error) { replyError(res, error, 'Failed to retrieve salary details'); }
};
