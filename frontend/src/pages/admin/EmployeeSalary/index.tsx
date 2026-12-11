import { useCallback, useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import type { AxiosError } from 'axios';
import { accrueSalaries, createAttendance, deleteAttendance, exportSalaries, getAttendance, getEmployees, getSalaries, updateAttendance, updateSalaryStatus } from '../../../api/hrSalaryApi';
import type { Attendance, Employee, SalaryRow } from '../../../api/hrSalaryApi';
import './EmployeeSalary.css';

const money = (value: number | string) => `₹${Number(value || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
const monthName = (value: string) => new Date(`${value}-01T00:00:00`).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
const errText = (error: unknown) => (error as AxiosError<{ message?: string }>).response?.data?.message || 'The request could not be completed.';
const exportErrText = async (error: unknown) => {
  const response = (error as AxiosError<Blob>).response;
  if (response?.data instanceof Blob) {
    try {
      const body = JSON.parse(await response.data.text()) as { message?: string };
      if (body.message) return body.message;
    } catch { /* The server may return a non-JSON proxy error. */ }
  }
  if (error instanceof Error && error.message) return error.message;
  return response ? `Excel export failed (HTTP ${response.status}). Please retry or contact support.` : errText(error);
};
const attendanceLabels: Record<string, string> = { PRESENT: 'Present', HALF_DAY: 'Half day', PAID_LEAVE: 'Paid leave', UNPAID_LEAVE: 'Unpaid leave', ABSENT: 'Absent' };
const daysInMonth = (value: string) => { const [year, monthNumber] = value.split('-').map(Number); return new Date(Date.UTC(year, monthNumber, 0)).getUTCDate(); };

const EmployeeSalary = () => {
  const navigate = useNavigate();
  const [month, setMonth] = useState(new Date().toISOString().slice(0, 7));
  const [workingDays, setWorkingDays] = useState(daysInMonth(new Date().toISOString().slice(0, 7)));
  const [rows, setRows] = useState<SalaryRow[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [filters, setFilters] = useState({ department: '', designation: '', employee_id: '', status: '' });
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [attendanceEmployee, setAttendanceEmployee] = useState<Employee | null>(null);
  const [attendanceRows, setAttendanceRows] = useState<Attendance[]>([]);
  const [attendanceEditingId, setAttendanceEditingId] = useState<number | null>(null);
  const [attendanceForm, setAttendanceForm] = useState({ attendance_date: `${month}-${new Date().getDate().toString().padStart(2, '0')}`, status: 'PRESENT', approval_status: 'PENDING', overtime_amount: '0', deduction_amount: '0', remarks: '' });

  const load = useCallback(async () => {
    try {
      const [salaryResponse, employeeResponse] = await Promise.all([
        getSalaries({ month, working_days: workingDays, ...filters, page, page_size: 10 }), getEmployees()
      ]);
      setRows(salaryResponse.data.data || []);
      setTotal(salaryResponse.data.pagination?.total || 0); setPages(salaryResponse.data.pagination?.pages || 0);
      setEmployees(employeeResponse.data.data || []);
    } catch (err) { setError(errText(err)); setRows([]); }
    finally { setLoading(false); }
  }, [month, workingDays, filters, page]);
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
    setWorkingDays(daysInMonth(nextMonth));
  };
  const changeMonth = (nextMonth: string) => { setMonth(nextMonth); setWorkingDays(daysInMonth(nextMonth)); setPage(1); };
  const setFilter = (key: keyof typeof filters, value: string) => { setFilters((current) => ({ ...current, [key]: value, ...(key === 'department' ? { designation: '' } : {}) })); setPage(1); };
  const accrue = async () => { setSaving(true); setError(''); setNotice(''); try { const response = await accrueSalaries(month, workingDays); setNotice(response.data.message); await load(); } catch (err) { setError(errText(err)); } finally { setSaving(false); } };
  const changeStatus = async (row: SalaryRow, status: string) => {
    if (!row.id) { setError('Save this month’s accrual before changing salary status.'); return; }
    setSaving(true); setError(''); try { await updateSalaryStatus(row.id, status); await load(); } catch (err) { setError(errText(err)); } finally { setSaving(false); }
  };
  const openAttendance = async () => {
    const employee = employees.find((item) => String(item.id) === filters.employee_id);
    if (!employee) { setError('Select an employee in the Employee filter before managing attendance.'); return; }
    setAttendanceEmployee(employee); setError('');
    const day = Math.min(new Date().getDate(), daysInMonth(month));
    setAttendanceForm((form) => ({ ...form, attendance_date: `${month}-${String(day).padStart(2, '0')}`, deduction_amount: '0' }));
    try { const response = await getAttendance({ employee_id: String(employee.id), month }); setAttendanceRows(response.data.data || []); }
    catch (err) { setError(errText(err)); }
  };
  const refreshAttendance = async () => { if (!attendanceEmployee) return; const response = await getAttendance({ employee_id: String(attendanceEmployee.id), month }); setAttendanceRows(response.data.data || []); };
  const saveAttendance = async (event: FormEvent) => {
    event.preventDefault(); if (!attendanceEmployee) return;
    setSaving(true); setError('');
    try {
      const payload = { ...attendanceForm, deduction_amount: 0, employee_id: attendanceEmployee.id };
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
    setAttendanceForm({ attendance_date: record.attendance_date.slice(0, 10), status: record.status, approval_status: record.approval_status, overtime_amount: String(record.overtime_amount), deduction_amount: '0', remarks: record.remarks || '' });
  };
  const downloadExcel = async () => {
    setSaving(true); setError(''); setNotice('');
    try {
      const response = await exportSalaries({ month, working_days: workingDays, ...filters });
      const blob = response.data as Blob;
      const signature = new Uint8Array(await blob.slice(0, 4).arrayBuffer());
      if (!String(response.headers['content-type'] || '').includes('spreadsheetml') || signature[0] !== 0x50 || signature[1] !== 0x4b) {
        throw new Error('The salary export endpoint did not return a valid .xlsx file.');
      }
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a'); link.href = url; link.download = `employee-salaries-${month}.xlsx`; document.body.appendChild(link); link.click(); link.remove(); window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) { setError(await exportErrText(err)); }
    finally { setSaving(false); }
  };

  return <main className="salary-page">
    <div className="salary-heading"><div><span className="salary-eyebrow">HUMAN RESOURCES</span><h1>Employee Salary</h1><p>Calculate monthly payable salary from approved attendance.</p></div><div className="salary-heading-actions"><button className="salary-secondary-button" onClick={() => void downloadExcel()} disabled={saving}>{saving ? 'Preparing…' : 'Download Excel'}</button><button className="salary-button" onClick={() => void accrue()} disabled={saving || !employees.length}>{saving ? 'Saving…' : 'Calculate & Save Accrual'}</button></div></div>
    {error && <div className="salary-alert error">{error}</div>}{notice && <div className="salary-alert success">{notice}</div>}
    <section className="salary-month-banner"><div><span className="salary-eyebrow">SALARY MONTH</span><h2>{monthName(month)}</h2><p>Absence deductions are calculated from selected working days.</p></div><div className="salary-month-controls"><button type="button" onClick={() => moveMonth(-1)}>Previous</button><input type="month" value={month} onChange={(event) => changeMonth(event.target.value)} /><button type="button" onClick={() => moveMonth(1)}>Next</button><label className="salary-working-days">Working days<select aria-label="Working days for selected salary month" value={workingDays} onChange={(event) => setWorkingDays(Number(event.target.value))}>{Array.from({ length: 31 }, (_, index) => index + 1).map((value) => <option key={value} value={value}>{value} {value === 1 ? 'day' : 'days'}</option>)}</select></label></div></section>
    <section className="salary-table-card"><div className="salary-filters">
      <label>Department<select value={filters.department} onChange={(event) => setFilter('department', event.target.value)}><option value="">All departments</option>{departments.map((value) => <option key={value}>{value}</option>)}</select></label>
      <label>Designation<select value={filters.designation} onChange={(event) => setFilter('designation', event.target.value)}><option value="">All designations</option>{designations.map((value) => <option key={value}>{value}</option>)}</select></label>
      <label>Employee<select value={filters.employee_id} onChange={(event) => setFilter('employee_id', event.target.value)}><option value="">All employees</option>{employees.map((employee) => <option key={employee.id} value={employee.id}>{employee.employee_no} · {employee.full_name || `${employee.first_name} ${employee.last_name || ''}`}</option>)}</select></label>
      <label>Salary status<select value={filters.status} onChange={(event) => setFilter('status', event.target.value)}><option value="">All statuses</option><option value="PENDING">Pending</option><option value="PAID">Paid</option></select></label>
    </div><div className="salary-table-tools"><span>Manage attendance for the selected employee</span><button type="button" className="salary-secondary-button" onClick={() => void openAttendance()} disabled={saving || !filters.employee_id}>Manage attendance</button></div><div className="salary-table-scroll"><table><thead><tr><th>Employee number</th><th>Employee name</th><th>Department</th><th>Designation</th><th>Salary month</th><th>Working days</th><th>Present days</th><th>Half days</th><th>Paid leave</th><th>Unpaid leave</th><th>Absent days</th><th>Overtime</th><th>Gross earnings</th><th>Deductions</th><th>Payable salary</th><th>Salary status</th><th>Actions</th></tr></thead><tbody>
      {loading ? <tr><td colSpan={17} className="salary-empty">Loading salary records…</td></tr> : rows.length === 0 ? <tr><td colSpan={17} className="salary-empty">{employees.length ? 'No salary records match these filters.' : 'No employee records yet. Use the Add Employee tab to create an employee.'}</td></tr> : rows.map((row) => <tr key={row.employee_id}><td>{row.employee_no}</td><td>{row.employee_name}</td><td>{row.department}</td><td>{row.designation}</td><td>{monthName(month)}</td><td>{row.working_days}</td><td>{row.present_days}</td><td>{row.half_days}</td><td>{row.paid_leave_days}</td><td>{row.unpaid_leave_days}</td><td>{row.absent_days}</td><td>{money(row.overtime_amount)}</td><td>{money(row.monthly_salary_rate)}</td><td>{money(row.deductions)}</td><td><b>{money(row.net_salary)}</b><small className="salary-deduction-note">Absent deduction: {money(row.deductions)}</small></td><td><select className={`salary-status status-${row.status.toLowerCase()}`} value={row.status} disabled={saving || !row.id} title={!row.id ? 'Calculate and save this month before changing salary status' : ''} onChange={(event) => void changeStatus(row, event.target.value)}><option value="PENDING">Pending</option><option value="PAID">Paid</option></select></td><td className="salary-actions"><button onClick={() => navigate(`/admin/employee-salary-details?employee=${row.employee_id}&month=${month}`)}>View details</button><button onClick={() => void openAttendance()}>Attendance</button></td></tr>)}
    </tbody></table></div><div className="salary-pagination"><span>Page {pages ? page : 0} of {pages} · {total} records</span><div><button disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button><button disabled={page >= pages} onClick={() => setPage(page + 1)}>Next</button></div></div></section>
    {attendanceEmployee && <div className="salary-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setAttendanceEmployee(null); }}><section className="salary-modal attendance-modal"><header><div><span className="salary-eyebrow">{attendanceEmployee.employee_no}</span><h2>Attendance · {attendanceEmployee.full_name || `${attendanceEmployee.first_name} ${attendanceEmployee.last_name || ''}`}</h2></div><button aria-label="Close" onClick={() => setAttendanceEmployee(null)}>×</button></header><div className="attendance-list">{attendanceRows.length ? attendanceRows.map((record) => <article key={record.id}><div><strong>{record.attendance_date}</strong><span>{attendanceLabels[record.status]} · {record.approval_status}</span><small>Salary deductions are calculated automatically from attendance.</small></div><div><button disabled={saving} onClick={() => editAttendance(record)}>Edit</button><button disabled={saving} onClick={() => void approveAttendance(record)}>{record.approval_status === 'APPROVED' ? 'Unapprove' : 'Approve'}</button><button disabled={saving} onClick={() => void removeAttendance(record)}>Remove</button></div></article>) : <p>No attendance records for this employee and month.</p>}</div><form className="attendance-form" onSubmit={saveAttendance}><label>Date<input required type="date" min={`${month}-01`} max={`${month}-${String(daysInMonth(month)).padStart(2, '0')}`} value={attendanceForm.attendance_date} onChange={(event) => setAttendanceForm({ ...attendanceForm, attendance_date: event.target.value })} /></label><label>Attendance<select value={attendanceForm.status} onChange={(event) => setAttendanceForm({ ...attendanceForm, status: event.target.value })}>{Object.entries(attendanceLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label><label>Overtime amount<input type="number" min="0" step="0.01" value={attendanceForm.overtime_amount} onChange={(event) => setAttendanceForm({ ...attendanceForm, overtime_amount: event.target.value })} /></label><label className="attendance-remarks">Remarks<input value={attendanceForm.remarks} onChange={(event) => setAttendanceForm({ ...attendanceForm, remarks: event.target.value })} /></label><label>Approval<select value={attendanceForm.approval_status} onChange={(event) => setAttendanceForm({ ...attendanceForm, approval_status: event.target.value })}><option value="PENDING">Pending</option><option value="APPROVED">Approved</option><option value="REJECTED">Rejected</option></select></label><div className="attendance-form-actions">{attendanceEditingId && <button type="button" onClick={() => { setAttendanceEditingId(null); setAttendanceForm({ ...attendanceForm, status: 'PRESENT', approval_status: 'PENDING', overtime_amount: '0', deduction_amount: '0', remarks: '' }); }}>Cancel edit</button>}<button className="salary-button" disabled={saving}>{attendanceEditingId ? 'Update attendance' : 'Save attendance'}</button></div></form><footer>Only approved attendance is counted. Absent days and salary deductions are calculated automatically. Save or recalculate after attendance changes.</footer></section></div>}
  </main>;
};

export default EmployeeSalary;
