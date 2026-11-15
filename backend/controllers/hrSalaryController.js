'use strict';

const db = require('../models');
const { Op } = require('sequelize');
const { Employee, EmployeeAttendance, EmployeeMonthlySalary, EmployeeSalaryIncrement, User } = db;

const attendanceStatuses = ['PRESENT', 'HALF_DAY', 'PAID_LEAVE', 'UNPAID_LEAVE', 'ABSENT'];
const approvalStatuses = ['PENDING', 'APPROVED', 'REJECTED'];
const salaryStatuses = ['IN_PROGRESS', 'PENDING_REVIEW', 'APPROVED', 'PAID'];
const salaryTransitions = { IN_PROGRESS: ['IN_PROGRESS', 'PENDING_REVIEW'], PENDING_REVIEW: ['PENDING_REVIEW', 'IN_PROGRESS', 'APPROVED'], APPROVED: ['APPROVED', 'PAID'], PAID: ['PAID'] };
const validDate = (value) => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00.000Z`)) && new Date(`${value}T00:00:00.000Z`).toISOString().slice(0, 10) === value;
const validMonth = (value) => typeof value === 'string' && /^\d{4}-\d{2}$/.test(value) && Number(value.slice(5, 7)) >= 1 && Number(value.slice(5, 7)) <= 12;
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
  const applicable = increments.filter((increment) => increment.effective_date <= date).sort((a, b) => a.effective_date.localeCompare(b.effective_date));
  if (applicable.length) return Number(applicable[applicable.length - 1].revised_salary);
  const first = [...increments].sort((a, b) => a.effective_date.localeCompare(b.effective_date))[0];
  return first ? Number(first.previous_salary) : Number(employee.current_salary);
};

const getMonthCalculation = async (employee, month, existing, transaction) => {
  const bounds = monthBounds(month);
  const attendance = await EmployeeAttendance.findAll({
    where: { employee_id: employee.id, attendance_date: { [Op.between]: [bounds.start, bounds.asOf] }, approval_status: 'APPROVED' },
    attributes: ['status', 'overtime_amount', 'deduction_amount'], raw: true, transaction
  });
  const increments = await EmployeeSalaryIncrement.findAll({ where: { employee_id: employee.id }, attributes: ['effective_date', 'previous_salary', 'revised_salary'], raw: true, transaction });
  const counts = { PRESENT: 0, HALF_DAY: 0, PAID_LEAVE: 0, UNPAID_LEAVE: 0, ABSENT: 0 };
  let overtimeAmount = 0;
  let deductions = 0;
  for (const row of attendance) {
    counts[row.status] += 1;
    overtimeAmount += Number(row.overtime_amount || 0);
    deductions += Number(row.deduction_amount || 0);
  }
  const payUnits = counts.PRESENT + counts.PAID_LEAVE + counts.HALF_DAY * 0.5;
  const plannedDays = workingDaysInMonth(bounds.year, bounds.monthNumber);
  const salaryRate = rateAtDate(employee, increments, bounds.end);
  const baseEarnings = plannedDays ? (salaryRate / plannedDays) * payUnits : 0;
  const gross = roundMoney(baseEarnings + overtimeAmount);
  const deductionTotal = roundMoney(deductions);
  const snapshot = existing?.toJSON ? existing.toJSON() : existing;
  const frozenSnapshot = snapshot && ['APPROVED', 'PAID'].includes(snapshot.status);
  const values = {
    employee_id: employee.id, salary_month: bounds.start,
    working_days: attendance.length, present_days: counts.PRESENT, half_days: counts.HALF_DAY,
    paid_leave_days: counts.PAID_LEAVE, unpaid_leave_days: counts.UNPAID_LEAVE, absent_days: counts.ABSENT,
    overtime_amount: roundMoney(overtimeAmount), gross_earnings: gross, deductions: deductionTotal,
    net_salary: roundMoney(gross - deductionTotal), calculated_at: new Date()
  };
  if (frozenSnapshot) {
    for (const field of ['working_days', 'present_days', 'half_days', 'paid_leave_days', 'unpaid_leave_days', 'absent_days', 'overtime_amount', 'gross_earnings', 'deductions', 'net_salary']) {
      values[field] = snapshot[field];
    }
  }
  return {
    ...values,
    id: snapshot?.id || null,
    status: snapshot?.status || 'IN_PROGRESS',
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
    const data = employees.map((employee) => ({ ...employee.toJSON(), full_name: fullName(employee) }));
    res.json({ success: true, data, filters: { departments: [...new Set(data.map((employee) => employee.department))].sort(), designations: [...new Set(data.map((employee) => employee.designation))].sort() } });
  } catch (error) { replyError(res, error, 'Failed to retrieve employees'); }
};

exports.createEmployee = async (req, res) => {
  try {
    const employeeNo = String(req.body.employee_no || '').trim();
    const firstName = String(req.body.first_name || '').trim();
    const department = String(req.body.department || '').trim();
    const designation = String(req.body.designation || '').trim();
    const salary = Number(req.body.current_salary);
    if (!employeeNo || !firstName || !department || !designation || !Number.isFinite(salary) || salary <= 0) return res.status(400).json({ success: false, message: 'Employee number, name, department, designation, and a positive salary are required' });
    if (req.body.joined_on && !validDate(req.body.joined_on)) return res.status(400).json({ success: false, message: 'Join date must be a valid YYYY-MM-DD date' });
    const employee = await Employee.create({
      user_id: req.body.user_id || null, employee_no: employeeNo, first_name: firstName,
      last_name: String(req.body.last_name || '').trim() || null, email: String(req.body.email || '').trim() || null,
      phone: String(req.body.phone || '').trim() || null, department, designation,
      employment_status: req.body.employment_status === 'INACTIVE' ? 'INACTIVE' : 'ACTIVE',
      salary_frequency: 'MONTHLY', current_salary: roundMoney(salary), joined_on: req.body.joined_on || null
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
    const allowed = ['employee_no', 'first_name', 'last_name', 'email', 'phone', 'department', 'designation', 'employment_status', 'joined_on'];
    const updates = {};
    for (const field of allowed) if (req.body[field] !== undefined) updates[field] = typeof req.body[field] === 'string' ? req.body[field].trim() : req.body[field];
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
    const duplicateDate = await EmployeeSalaryIncrement.findOne({ where: { employee_id: employee.id, effective_date: effectiveDate }, transaction });
    if (duplicateDate) { await transaction.rollback(); return res.status(400).json({ success: false, message: 'An employee can have only one salary increment per effective date' }); }
    const preceding = await EmployeeSalaryIncrement.findOne({ where: { employee_id: employee.id, effective_date: { [Op.lt]: effectiveDate } }, order: [['effective_date', 'DESC'], ['id', 'DESC']], transaction });
    const previousSalary = preceding ? Number(preceding.revised_salary) : Number(employee.current_salary);
    const incrementAmount = roundMoney(previousSalary * percentage / 100);
    const increment = await EmployeeSalaryIncrement.create({ employee_id: employee.id, previous_salary: previousSalary, increment_percentage: percentage, increment_amount: incrementAmount, revised_salary: roundMoney(previousSalary + incrementAmount), salary_frequency: 'MONTHLY', effective_date: effectiveDate, reason, updated_by: req.user?.id || null }, { transaction });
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

exports.listSalaries = async (req, res) => {
  try {
    const month = String(req.query.month || new Date().toISOString().slice(0, 7));
    if (!validMonth(month)) return res.status(400).json({ success: false, message: 'Salary month must use YYYY-MM format' });
    const employees = await Employee.findAll({ where: { deleted_at: null, employment_status: 'ACTIVE' }, order: [['first_name', 'ASC'], ['last_name', 'ASC']] });
    const snapshots = await EmployeeMonthlySalary.findAll({ where: { salary_month: `${month}-01` } });
    const snapshotMap = new Map(snapshots.map((record) => [String(record.employee_id), record]));
    const rows = await Promise.all(employees.map((employee) => getMonthCalculation(employee, month, snapshotMap.get(String(employee.id)))));
    const summary = rows.reduce((total, row) => ({
      employee_count: total.employee_count + 1,
      gross_earnings: roundMoney(total.gross_earnings + Number(row.gross_earnings)),
      deductions: roundMoney(total.deductions + Number(row.deductions)),
      net_salary: roundMoney(total.net_salary + Number(row.net_salary))
    }), { employee_count: 0, gross_earnings: 0, deductions: 0, net_salary: 0 });
    const search = String(req.query.search || '').trim().toLowerCase();
    const filtered = rows.filter((row) => (!req.query.department || row.department === req.query.department)
      && (!req.query.designation || row.designation === req.query.designation)
      && (!req.query.employee_id || String(row.employee_id) === String(req.query.employee_id))
      && (!req.query.status || row.status === req.query.status)
      && (!search || `${row.employee_no} ${row.employee_name} ${row.department} ${row.designation}`.toLowerCase().includes(search)));
    const { page, pageSize } = paginationFor(req.query);
    const data = filtered.slice((page - 1) * pageSize, page * pageSize);
    const departments = [...new Set(rows.map((row) => row.department))].sort();
    const designations = [...new Set(rows.map((row) => row.designation))].sort();
    res.json({ success: true, data, summary, filters: { departments, designations }, pagination: { page, page_size: pageSize, total: filtered.length, pages: Math.ceil(filtered.length / pageSize) } });
  } catch (error) { replyError(res, error, 'Failed to calculate employee salaries'); }
};

exports.accrueSalaries = async (req, res) => {
  const month = String(req.body.month || '');
  if (!validMonth(month)) return res.status(400).json({ success: false, message: 'Salary month must use YYYY-MM format' });
  const transaction = await db.sequelize.transaction();
  try {
    const employees = await Employee.findAll({ where: { deleted_at: null, employment_status: 'ACTIVE' }, order: [['id', 'ASC']], transaction, lock: transaction.LOCK.UPDATE });
    let calculated = 0;
    let unchanged = 0;
    for (const employee of employees) {
      const existing = await EmployeeMonthlySalary.findOne({ where: { employee_id: employee.id, salary_month: `${month}-01` }, transaction, lock: transaction.LOCK.UPDATE });
      if (existing && ['APPROVED', 'PAID'].includes(existing.status)) { unchanged += 1; continue; }
      const calculation = await getMonthCalculation(employee, month, existing, transaction);
      const { id, status, status_updated_at, paid_at, notes, employee_no, employee_name, email, department, designation, salary_frequency, monthly_salary_rate, ...values } = calculation;
      if (existing) await existing.update({ ...values, calculated_at: new Date() }, { transaction });
      else await EmployeeMonthlySalary.create({ ...values, status: 'IN_PROGRESS' }, { transaction });
      calculated += 1;
    }
    await transaction.commit();
    res.json({ success: true, message: `${calculated} salary records calculated${unchanged ? `; ${unchanged} approved or paid records were preserved` : ''}`, data: { calculated, unchanged } });
  } catch (error) { if (!transaction.finished) await transaction.rollback(); replyError(res, error, 'Failed to save monthly salary accrual'); }
};

exports.updateSalaryStatus = async (req, res) => {
  try {
    const record = await EmployeeMonthlySalary.findByPk(req.params.salaryId);
    if (!record) return res.status(404).json({ success: false, message: 'Salary accrual not found. Recalculate this month first.' });
    const status = String(req.body.status || '').toUpperCase();
    if (!salaryStatuses.includes(status)) return res.status(400).json({ success: false, message: 'Invalid salary status' });
    if (!(salaryTransitions[record.status] || []).includes(status)) return res.status(400).json({ success: false, message: `Salary cannot move from ${record.status.replaceAll('_', ' ')} to ${status.replaceAll('_', ' ')}` });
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
