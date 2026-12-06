import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import type { FormEvent } from 'react';
import type { AxiosError } from 'axios';
import { createEmployee, createIncrement, deleteIncrement, getEmployee, getEmployees, updateIncrement } from '../../../api/hrSalaryApi';
import type { Employee, Increment } from '../../../api/hrSalaryApi';
import './EmployeeSalaryDetails.css';

const money = (value: number | string) => `₹${Number(value || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
const dateLabel = (value?: string | null) => value ? new Date(`${value.slice(0, 10)}T00:00:00`).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—';
const errText = (error: unknown) => (error as AxiosError<{ message?: string }>).response?.data?.message || 'The request could not be completed.';
type IncrementForm = { effective_date: string; increment_percentage: string; reason: string };
const initialIncrement: IncrementForm = { effective_date: new Date().toISOString().slice(0, 10), increment_percentage: '', reason: '' };
type EmployeeForm = { employee_no: string; first_name: string; last_name: string; email: string; phone: string; department: string; designation: string; current_salary: string; joined_on: string };
const initialEmployee: EmployeeForm = { employee_no: '', first_name: '', last_name: '', email: '', phone: '', department: '', designation: '', current_salary: '', joined_on: '' };

const EmployeeSalaryDetails = () => {
  const [searchParams] = useSearchParams();
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [selectedId, setSelectedId] = useState(searchParams.get('employee') || '');
  const [search, setSearch] = useState('');
  const [employee, setEmployee] = useState<Employee | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [modal, setModal] = useState<'add' | 'edit' | 'view' | 'employee' | null>(null);
  const [activeIncrement, setActiveIncrement] = useState<Increment | null>(null);
  const [incrementForm, setIncrementForm] = useState<IncrementForm>(initialIncrement);
  const [employeeForm, setEmployeeForm] = useState<EmployeeForm>(initialEmployee);

  const loadEmployees = useCallback(async () => {
    try {
      const response = await getEmployees(); const list: Employee[] = response.data.data || [];
      setEmployees(list);
      if (!selectedId && list.length) setSelectedId(String(list[0].id));
      if (!list.length) setLoading(false);
    } catch (err) { setError(errText(err)); }
  }, [selectedId]);
  const loadEmployee = useCallback(async () => {
    if (!selectedId) return;
    try { const response = await getEmployee(selectedId); setEmployee(response.data.data); }
    catch (err) { setEmployee(null); setError(errText(err)); }
    finally { setLoading(false); }
  }, [selectedId]);
  // Fetches and state updates occur after the API promise resolves.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { void loadEmployees(); }, [loadEmployees]);
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { void loadEmployee(); }, [loadEmployee]);

  const filteredEmployees = useMemo(() => employees.filter((item) => `${item.employee_no} ${item.first_name} ${item.last_name || ''}`.toLowerCase().includes(search.toLowerCase())), [employees, search]);
  const openCreate = () => { setIncrementForm(initialIncrement); setActiveIncrement(null); setModal('add'); };
  const openEdit = (increment: Increment) => { setActiveIncrement(increment); setIncrementForm({ effective_date: increment.effective_date.slice(0, 10), increment_percentage: String(increment.increment_percentage), reason: increment.reason }); setModal('edit'); };
  const closeModal = () => { if (!saving) setModal(null); };
  const percentage = Number(incrementForm.increment_percentage || 0);
  const current = Number(employee?.current_salary || 0);
  const incrementAmount = Math.round(current * percentage) / 100;
  const revised = Math.round((current + incrementAmount) * 100) / 100;

  const saveIncrement = async (event: FormEvent) => {
    event.preventDefault(); if (!employee) return;
    setSaving(true); setError(''); setNotice('');
    try {
      const payload = { effective_date: incrementForm.effective_date, increment_percentage: percentage, reason: incrementForm.reason.trim() };
      if (modal === 'edit' && activeIncrement) await updateIncrement(employee.id, activeIncrement.id, payload);
      else await createIncrement(employee.id, payload);
      setModal(null); setNotice('Salary increment saved.'); await loadEmployee();
    } catch (err) { setError(errText(err)); }
    finally { setSaving(false); }
  };
  const removeIncrement = async (increment: Increment) => {
    if (!employee || !window.confirm('Delete this salary increment?')) return;
    setSaving(true); setError('');
    try { await deleteIncrement(employee.id, increment.id); setNotice('Salary increment deleted.'); await loadEmployee(); }
    catch (err) { setError(errText(err)); }
    finally { setSaving(false); }
  };
  const saveEmployee = async (event: FormEvent) => {
    event.preventDefault(); setSaving(true); setError('');
    try { const response = await createEmployee({ ...employeeForm, current_salary: Number(employeeForm.current_salary), joined_on: employeeForm.joined_on || null }); const created = response.data.data; setModal(null); setEmployeeForm(initialEmployee); await loadEmployees(); setSelectedId(String(created.id)); setNotice('Employee profile saved.'); }
    catch (err) { setError(errText(err)); }
    finally { setSaving(false); }
  };
  const latestIncrement = employee?.increments?.find((item) => item.effective_date <= new Date().toISOString().slice(0, 10));

  return <main className="salary-details-page">
    <Link className="salary-back-link" to="/admin/employee-salary">← &nbsp;Back to Employee Salary</Link>
    <div className="salary-details-heading"><div><span className="salary-details-eyebrow">HUMAN RESOURCES</span><h1>Employee Salary Details</h1><p>Review current employee salary and maintain effective-dated increment history.</p></div><div className="salary-details-heading-actions"><button className="salary-details-secondary" onClick={() => setModal('employee')}>＋ &nbsp; Add employee</button><button className="salary-details-primary" onClick={openCreate} disabled={!employee}>＋ &nbsp; Add increment</button></div></div>
    {error && <div className="salary-details-alert error">{error}</div>}{notice && <div className="salary-details-alert">{notice}</div>}
    <section className="employee-picker"><div className="picker-intro"><span className="picker-icon">♙</span><div><strong>Employee selection</strong><small>Find and select an active employee to review salary details.</small></div></div><label>Search employees<input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search by name or employee number…" /></label><label>Active employee<select value={selectedId} onChange={(event) => setSelectedId(event.target.value)}><option value="">Select employee</option>{filteredEmployees.map((item) => <option key={item.id} value={item.id}>{item.employee_no} · {item.full_name || `${item.first_name} ${item.last_name || ''}`}</option>)}</select></label><small className="picker-note">✓ &nbsp; Inactive employees and preserved history are intentionally hidden from this screen.</small></section>
    {!employees.length && !loading ? <section className="salary-no-employee"><h2>No active employee records</h2><p>Add an employee profile with a monthly salary to start managing salary increments.</p><button className="salary-details-primary" onClick={() => setModal('employee')}>＋ &nbsp; Add employee</button></section> : loading ? <div className="salary-details-loading">Loading employee salary…</div> : employee && <>
      <section className="employee-salary-top"><article className="employee-profile-card"><div className="employee-profile-head"><div className="employee-avatar">{`${employee.first_name[0] || ''}${employee.last_name?.[0] || ''}`}</div><div><span className="salary-details-eyebrow">EMPLOYEE PROFILE</span><h2>{employee.full_name || `${employee.first_name} ${employee.last_name || ''}`}</h2><small>{employee.employee_no}</small></div><span className="employee-active-pill">Active</span></div><div className="employee-profile-meta"><div><small>Department</small><strong>{employee.department || '—'}</strong></div><div><small>Designation</small><strong>{employee.designation || '—'}</strong></div><div><small>Employment status</small><strong>{employee.employment_status === 'ACTIVE' ? 'Active' : 'Inactive'}</strong></div></div></article>
      <article className="current-salary-card"><div className="current-salary-head"><span className="salary-details-eyebrow">CURRENT SALARY</span><span className="employee-active-pill">Current rate</span></div><strong className="current-salary-amount">{money(employee.current_salary)}</strong><small>per month</small><div className="current-salary-meta"><div><small>Salary frequency</small><strong>Monthly</strong></div><div><small>Previous salary</small><strong>{money(latestIncrement?.previous_salary || employee.previous_salary || employee.current_salary)}</strong></div><div><small>Effective from</small><strong>{dateLabel(latestIncrement?.effective_date || employee.joined_on)}</strong></div><div><small>Last increment date</small><strong>{dateLabel(employee.last_increment_date)}</strong></div></div></article></section>
      <section className="increment-history-card"><div className="increment-history-heading"><div><h2>Salary increment history</h2><small>{employee.increments?.length || 0} effective-dated salary changes</small></div><button className="salary-details-primary" onClick={openCreate}>＋ &nbsp; Add increment</button></div><div className="increment-table-wrap"><table><thead><tr><th>Effective date</th><th>Previous salary</th><th>Increment percentage</th><th>Increment amount</th><th>Revised salary</th><th>Salary frequency</th><th>Reason</th><th>Updated by</th><th>Actions</th></tr></thead><tbody>{employee.increments?.length ? employee.increments.map((item) => <tr key={item.id}><td>{dateLabel(item.effective_date)}</td><td>{money(item.previous_salary)}</td><td>{Number(item.increment_percentage).toFixed(2)}%</td><td>{money(item.increment_amount)}</td><td><strong>{money(item.revised_salary)}</strong></td><td>Monthly</td><td>{item.reason}</td><td>{item.UpdatedBy ? `${item.UpdatedBy.first_name || ''} ${item.UpdatedBy.last_name || ''}`.trim() : 'HR administrator'}<small>{dateLabel(item.created_at)}</small></td><td><div className="increment-actions"><button onClick={() => { setActiveIncrement(item); setModal('view'); }}>⌕ &nbsp;View</button><button onClick={() => openEdit(item)}>✎ &nbsp;Edit</button><button aria-label="Delete increment" onClick={() => void removeIncrement(item)} disabled={saving}>×</button></div></td></tr>) : <tr><td colSpan={9} className="salary-details-empty">No salary increments saved for this employee.</td></tr>}</tbody></table></div></section>
    </>}
    {modal === 'add' || modal === 'edit' ? <div className="salary-details-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget) closeModal(); }}><form className="increment-modal" onSubmit={saveIncrement}><header><div><span className="salary-details-eyebrow">{modal === 'add' ? 'NEW SALARY INCREMENT' : 'MODIFY INCREMENT'}</span><h2>{modal === 'add' ? 'Add salary increment' : 'Update salary increment'}</h2></div><button type="button" onClick={closeModal}>×</button></header><div className="increment-employee-summary"><span className="employee-avatar small">{employee?.first_name[0]}{employee?.last_name?.[0] || ''}</span><div><strong>{employee?.full_name || `${employee?.first_name} ${employee?.last_name || ''}`}</strong><small>{employee?.employee_no} · Monthly salary</small></div></div><div className="increment-calculation"><label>Current salary<div className="readonly-value">{money(activeIncrement?.previous_salary || current)}</div></label><label>Increment percentage (%)<input required type="number" min="0.001" max="1000" step="0.001" value={incrementForm.increment_percentage} onChange={(event) => setIncrementForm({ ...incrementForm, increment_percentage: event.target.value })} /></label><label>Increment amount<div className="readonly-value emphasized">{money(activeIncrement ? Number(activeIncrement.previous_salary) * percentage / 100 : incrementAmount)}</div></label><label>Revised salary<div className="readonly-value emphasized">{money(activeIncrement ? Number(activeIncrement.previous_salary) * (1 + percentage / 100) : revised)}</div></label></div><div className="increment-extra-fields"><label>Effective from date<input required type="date" value={incrementForm.effective_date} onChange={(event) => setIncrementForm({ ...incrementForm, effective_date: event.target.value })} /></label><label>Reason for increment<textarea required maxLength={500} placeholder="Describe the performance, promotion, or adjustment reason" value={incrementForm.reason} onChange={(event) => setIncrementForm({ ...incrementForm, reason: event.target.value })} /></label></div><p className="increment-help">Saving creates an effective-dated history record. Previous salary records are retained rather than overwritten.</p><footer><button type="button" onClick={closeModal}>Cancel</button><button className="salary-details-primary" disabled={saving}>{saving ? 'Saving…' : 'Save increment'}</button></footer></form></div> : null}
    {modal === 'view' && activeIncrement ? <div className="salary-details-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget) closeModal(); }}><section className="increment-modal view-increment-modal"><header><div><span className="salary-details-eyebrow">INCREMENT DETAILS</span><h2>{employee?.full_name} salary change</h2></div><button onClick={closeModal}>×</button></header><div className="increment-detail-rows"><div><span>Effective date</span><strong>{dateLabel(activeIncrement.effective_date)}</strong></div><div><span>Previous salary</span><strong>{money(activeIncrement.previous_salary)}</strong></div><div><span>Increment</span><strong>{Number(activeIncrement.increment_percentage).toFixed(2)}% · {money(activeIncrement.increment_amount)}</strong></div><div><span>Revised salary</span><strong>{money(activeIncrement.revised_salary)} / Monthly</strong></div><div><span>Reason</span><strong>{activeIncrement.reason}</strong></div><div><span>Updated by</span><strong>{activeIncrement.UpdatedBy ? `${activeIncrement.UpdatedBy.first_name || ''} ${activeIncrement.UpdatedBy.last_name || ''}`.trim() : 'HR administrator'} · {dateLabel(activeIncrement.created_at)}</strong></div></div><footer><button onClick={closeModal}>Close</button></footer></section></div> : null}
    {modal === 'employee' ? <div className="salary-details-overlay"><form className="increment-modal employee-create-modal" onSubmit={saveEmployee}><header><div><span className="salary-details-eyebrow">NEW EMPLOYEE</span><h2>Add employee profile</h2></div><button type="button" onClick={closeModal}>×</button></header><div className="employee-create-grid"><label>Employee number<input required value={employeeForm.employee_no} onChange={(event) => setEmployeeForm({ ...employeeForm, employee_no: event.target.value })} /></label><label>First name<input required value={employeeForm.first_name} onChange={(event) => setEmployeeForm({ ...employeeForm, first_name: event.target.value })} /></label><label>Last name<input value={employeeForm.last_name} onChange={(event) => setEmployeeForm({ ...employeeForm, last_name: event.target.value })} /></label><label>Email<input type="email" value={employeeForm.email} onChange={(event) => setEmployeeForm({ ...employeeForm, email: event.target.value })} /></label><label>Phone<input value={employeeForm.phone} onChange={(event) => setEmployeeForm({ ...employeeForm, phone: event.target.value })} /></label><label>Department<input required value={employeeForm.department} onChange={(event) => setEmployeeForm({ ...employeeForm, department: event.target.value })} /></label><label>Designation<input required value={employeeForm.designation} onChange={(event) => setEmployeeForm({ ...employeeForm, designation: event.target.value })} /></label><label>Monthly salary<input required type="number" min="0.01" step="0.01" value={employeeForm.current_salary} onChange={(event) => setEmployeeForm({ ...employeeForm, current_salary: event.target.value })} /></label><label>Joining date<input type="date" value={employeeForm.joined_on} onChange={(event) => setEmployeeForm({ ...employeeForm, joined_on: event.target.value })} /></label></div><footer><button type="button" onClick={closeModal}>Cancel</button><button className="salary-details-primary" disabled={saving}>{saving ? 'Saving…' : 'Save employee'}</button></footer></form></div> : null}
  </main>;
};

export default EmployeeSalaryDetails;
