import { useCallback, useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import type { AxiosError } from 'axios';
import { accrueSalaries, createAttendance, deleteAttendance, getAttendance, getEmployees, getSalaries, updateAttendance, updateSalaryStatus } from '../../../api/hrSalaryApi';
import type { Attendance, Employee, SalaryRow } from '../../../api/hrSalaryApi';
import './EmployeeSalary.css';

const money = (value: number | string) => `₹${Number(value || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
const monthName = (value: string) => new Date(`${value}-01T00:00:00`).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
const errText = (error: unknown) => (error as AxiosError<{ message?: string }>).response?.data?.message || 'The request could not be completed.';
const statusLabel: Record<string, string> = { IN_PROGRESS: 'In Progress', PENDING_REVIEW: 'Pending Review', APPROVED: 'Approved', PAID: 'Paid' };
const attendanceLabels: Record<string, string> = { PRESENT: 'Present', HALF_DAY: 'Half day', PAID_LEAVE: 'Paid leave', UNPAID_LEAVE: 'Unpaid leave', ABSENT: 'Absent' };

const EmployeeSalary = () => {
  const navigate = useNavigate();
  const [month, setMonth] = useState(new Date().toISOString().slice(0, 7));
  const [rows, setRows] = useState<SalaryRow[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [summary, setSummary] = useState({ employee_count: 0, gross_earnings: 0, deductions: 0, net_salary: 0 });
  const [filters, setFilters] = useState({ department: '', designation: '', employee_id: '', status: '' });
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [attendanceEmployee, setAttendanceEmployee] = useState<SalaryRow | null>(null);
  const [attendanceRows, setAttendanceRows] = useState<Attendance[]>([]);
  const [attendanceEditingId, setAttendanceEditingId] = useState<number | null>(null);
  const [attendanceForm, setAttendanceForm] = useState({ attendance_date: `${month}-${new Date().getDate().toString().padStart(2, '0')}`, status: 'PRESENT', approval_status: 'PENDING', overtime_amount: '0', deduction_amount: '0', remarks: '' });

  const load = useCallback(async () => {
    try {
      const [salaryResponse, employeeResponse] = await Promise.all([
        getSalaries({ month, ...filters, page, page_size: 10 }), getEmployees()
      ]);
      setRows(salaryResponse.data.data || []); setSummary(salaryResponse.data.summary || { employee_count: 0, gross_earnings: 0, deductions: 0, net_salary: 0 });
      setTotal(salaryResponse.data.pagination?.total || 0); setPages(salaryResponse.data.pagination?.pages || 0);
      setEmployees(employeeResponse.data.data || []);
    } catch (err) { setError(errText(err)); setRows([]); }
    finally { setLoading(false); }
  }, [month, filters, page]);
  // Fetches and state updates occur after the API promise resolves.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { void load(); }, [load]);

  const departments = useMemo(() => [...new Set(employees.map((employee) => employee.department))].sort(), [employees]);
  const designations = useMemo(() => [...new Set(employees.filter((employee) => !filters.department || employee.department === filters.department).map((employee) => employee.designation))].sort(), [employees, filters.department]);
  const moveMonth = (delta: number) => {
    const [year, monthNumber] = month.split('-').map(Number);
    if (!year || !monthNumber) return;
    const date = new Date(Date.UTC(year, monthNumber - 1 + delta, 1));
    const nextMonth = `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
    setPage(1);
    setMonth(nextMonth);
  };
  const setFilter = (key: keyof typeof filters, value: string) => { setFilters((current) => ({ ...current, [key]: value, ...(key === 'department' ? { designation: '' } : {}) })); setPage(1); };
  const accrue = async () => { setSaving(true); setError(''); setNotice(''); try { const response = await accrueSalaries(month); setNotice(response.data.message); await load(); } catch (err) { setError(errText(err)); } finally { setSaving(false); } };
  const changeStatus = async (row: SalaryRow, status: string) => {
    if (!row.id) { setError('Save this month’s accrual before changing salary status.'); return; }
    setSaving(true); setError(''); try { await updateSalaryStatus(row.id, status); await load(); } catch (err) { setError(errText(err)); } finally { setSaving(false); }
  };
  const openAttendance = async (row: SalaryRow) => {
    setAttendanceEmployee(row); setError('');
    try { const response = await getAttendance({ employee_id: String(row.employee_id), month }); setAttendanceRows(response.data.data || []); }
    catch (err) { setError(errText(err)); }
  };
  const refreshAttendance = async () => { if (!attendanceEmployee) return; const response = await getAttendance({ employee_id: String(attendanceEmployee.employee_id), month }); setAttendanceRows(response.data.data || []); };
  const saveAttendance = async (event: FormEvent) => {
    event.preventDefault(); if (!attendanceEmployee) return;
    setSaving(true); setError('');
    try {
      const payload = { ...attendanceForm, employee_id: attendanceEmployee.employee_id };
      if (attendanceEditingId) await updateAttendance(attendanceEditingId, payload);
      else await createAttendance(payload);
      await refreshAttendance(); setAttendanceEditingId(null); setAttendanceForm((form) => ({ ...form, remarks: '', overtime_amount: '0', deduction_amount: '0' })); await load();
    }
    catch (err) { setError(errText(err)); }
    finally { setSaving(false); }
  };
  const approveAttendance = async (record: Attendance) => { setSaving(true); try { await updateAttendance(record.id, { approval_status: record.approval_status === 'APPROVED' ? 'PENDING' : 'APPROVED' }); await refreshAttendance(); await load(); } catch (err) { setError(errText(err)); } finally { setSaving(false); } };
  const removeAttendance = async (record: Attendance) => { if (!window.confirm('Delete this attendance record?')) return; setSaving(true); try { await deleteAttendance(record.id); await refreshAttendance(); await load(); } catch (err) { setError(errText(err)); } finally { setSaving(false); } };
  const editAttendance = (record: Attendance) => {
    setAttendanceEditingId(record.id);
    setAttendanceForm({ attendance_date: record.attendance_date.slice(0, 10), status: record.status, approval_status: record.approval_status, overtime_amount: String(record.overtime_amount), deduction_amount: String(record.deduction_amount), remarks: record.remarks || '' });
  };

  return <main className="salary-page">
    <div className="salary-heading"><div><span className="salary-eyebrow">HUMAN RESOURCES</span><h1>Employee Salary</h1><p>Month-wise attendance accrual with finalized historical salary snapshots.</p></div><button className="salary-button" onClick={accrue} disabled={saving || !employees.length}>{saving ? 'Saving…' : 'Calculate / save accrual'}</button></div>
    {error && <div className="salary-alert error">{error}</div>}{notice && <div className="salary-alert success">{notice}</div>}
    <section className="salary-month-banner"><div><span className="salary-eyebrow">SALARY MONTH</span><h2>{monthName(month)}</h2><p>Current accrual recalculates from approved attendance.</p></div><div className="salary-month-controls"><button type="button" onClick={() => moveMonth(-1)}>Previous</button><input type="month" value={month} onChange={(event) => { setMonth(event.target.value); setPage(1); }} /><button type="button" onClick={() => moveMonth(1)}>Next</button></div></section>
    <section className="salary-summary-grid"><article><small>Total employees</small><strong>{summary.employee_count}</strong></article><article><small>Total gross earnings</small><strong>{money(summary.gross_earnings)}</strong></article><article><small>Total deductions</small><strong>{money(summary.deductions)}</strong></article><article><small>Net accrued salary</small><strong>{money(summary.net_salary)}</strong></article></section>
    <section className="salary-table-card"><div className="salary-filters">
      <label>Department<select value={filters.department} onChange={(event) => setFilter('department', event.target.value)}><option value="">All departments</option>{departments.map((value) => <option key={value}>{value}</option>)}</select></label>
      <label>Designation<select value={filters.designation} onChange={(event) => setFilter('designation', event.target.value)}><option value="">All designations</option>{designations.map((value) => <option key={value}>{value}</option>)}</select></label>
      <label>Employee<select value={filters.employee_id} onChange={(event) => setFilter('employee_id', event.target.value)}><option value="">All employees</option>{employees.map((employee) => <option key={employee.id} value={employee.id}>{employee.employee_no} · {employee.full_name || `${employee.first_name} ${employee.last_name || ''}`}</option>)}</select></label>
      <label>Salary status<select value={filters.status} onChange={(event) => setFilter('status', event.target.value)}><option value="">All statuses</option><option value="IN_PROGRESS">In Progress</option><option value="PENDING_REVIEW">Pending Review</option><option value="APPROVED">Approved</option><option value="PAID">Paid</option></select></label>
    </div><div className="salary-table-scroll"><table><thead><tr><th>Employee number</th><th>Employee name</th><th>Department</th><th>Designation</th><th>Salary month</th><th>Working days</th><th>Present</th><th>Half days</th><th>Paid leave</th><th>Unpaid leave</th><th>Absent</th><th>Overtime</th><th>Gross earnings</th><th>Deductions</th><th>Net accrued salary</th><th>Salary status</th><th>Actions</th></tr></thead><tbody>
      {loading ? <tr><td colSpan={17} className="salary-empty">Loading salary records…</td></tr> : rows.length === 0 ? <tr><td colSpan={17} className="salary-empty">{employees.length ? 'No salary records match these filters.' : 'No employee records yet. Add an employee in Employee Salary Details to begin.'}</td></tr> : rows.map((row) => <tr key={row.employee_id}><td>{row.employee_no}</td><td>{row.employee_name}</td><td>{row.department}</td><td>{row.designation}</td><td>{monthName(month)}</td><td>{row.working_days}</td><td>{row.present_days}</td><td>{row.half_days}</td><td>{row.paid_leave_days}</td><td>{row.unpaid_leave_days}</td><td>{row.absent_days}</td><td>{money(row.overtime_amount)}</td><td>{money(row.gross_earnings)}</td><td>{money(row.deductions)}</td><td><b>{money(row.net_salary)}</b></td><td><select className={`salary-status status-${row.status.toLowerCase()}`} value={row.status} disabled={saving || !row.id} title={!row.id ? 'Save monthly accrual before changing status' : ''} onChange={(event) => void changeStatus(row, event.target.value)}>{(row.status === 'IN_PROGRESS' ? ['IN_PROGRESS', 'PENDING_REVIEW'] : row.status === 'PENDING_REVIEW' ? ['PENDING_REVIEW', 'IN_PROGRESS', 'APPROVED'] : row.status === 'APPROVED' ? ['APPROVED', 'PAID'] : ['PAID']).map((status) => <option key={status} value={status}>{statusLabel[status]}</option>)}</select></td><td className="salary-actions"><button onClick={() => navigate(`/admin/employee-salary-details?employee=${row.employee_id}&month=${month}`)}>View details</button><button onClick={() => void openAttendance(row)}>Attendance</button></td></tr>)}
    </tbody></table></div><div className="salary-pagination"><span>Page {pages ? page : 0} of {pages} · {total} records</span><div><button disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button><button disabled={page >= pages} onClick={() => setPage(page + 1)}>Next</button></div></div></section>
    {attendanceEmployee && <div className="salary-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setAttendanceEmployee(null); }}><section className="salary-modal attendance-modal"><header><div><span className="salary-eyebrow">{attendanceEmployee.employee_no}</span><h2>Attendance · {attendanceEmployee.employee_name}</h2></div><button aria-label="Close" onClick={() => setAttendanceEmployee(null)}>×</button></header><div className="attendance-list">{attendanceRows.length ? attendanceRows.map((record) => <article key={record.id}><div><strong>{record.attendance_date}</strong><span>{attendanceLabels[record.status]} · {record.approval_status}</span><small>OT {money(record.overtime_amount)} · Deduction {money(record.deduction_amount)}</small></div><div><button disabled={saving} onClick={() => editAttendance(record)}>Edit</button><button disabled={saving} onClick={() => void approveAttendance(record)}>{record.approval_status === 'APPROVED' ? 'Unapprove' : 'Approve'}</button><button disabled={saving} onClick={() => void removeAttendance(record)}>Remove</button></div></article>) : <p>No attendance records for this employee and month.</p>}</div><form className="attendance-form" onSubmit={saveAttendance}><label>Date<input required type="date" min={`${month}-01`} max={`${month}-31`} value={attendanceForm.attendance_date} onChange={(event) => setAttendanceForm({ ...attendanceForm, attendance_date: event.target.value })} /></label><label>Attendance<select value={attendanceForm.status} onChange={(event) => setAttendanceForm({ ...attendanceForm, status: event.target.value })}>{Object.entries(attendanceLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label><label>Overtime amount<input type="number" min="0" step="0.01" value={attendanceForm.overtime_amount} onChange={(event) => setAttendanceForm({ ...attendanceForm, overtime_amount: event.target.value })} /></label><label>Deduction<input type="number" min="0" step="0.01" value={attendanceForm.deduction_amount} onChange={(event) => setAttendanceForm({ ...attendanceForm, deduction_amount: event.target.value })} /></label><label className="attendance-remarks">Remarks<input value={attendanceForm.remarks} onChange={(event) => setAttendanceForm({ ...attendanceForm, remarks: event.target.value })} /></label><label>Approval<select value={attendanceForm.approval_status} onChange={(event) => setAttendanceForm({ ...attendanceForm, approval_status: event.target.value })}><option value="PENDING">Pending</option><option value="APPROVED">Approved</option><option value="REJECTED">Rejected</option></select></label><div className="attendance-form-actions">{attendanceEditingId && <button type="button" onClick={() => { setAttendanceEditingId(null); setAttendanceForm({ ...attendanceForm, status: 'PRESENT', approval_status: 'PENDING', overtime_amount: '0', deduction_amount: '0', remarks: '' }); }}>Cancel edit</button>}<button className="salary-button" disabled={saving}>{attendanceEditingId ? 'Update attendance' : 'Save attendance'}</button></div></form><footer>Only approved attendance is used to calculate salary. Save or recalculate accrual after attendance changes.</footer></section></div>}
  </main>;
};

export default EmployeeSalary;
