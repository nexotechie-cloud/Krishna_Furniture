import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ChangeEvent, FormEvent } from 'react';
import type { AxiosError } from 'axios';
import { useNavigate } from 'react-router-dom';
import { createEmployee, getEmployees, updateEmployee, uploadEmployeePhoto } from '../../../api/hrSalaryApi';
import type { Employee } from '../../../api/hrSalaryApi';
import './AddEmployee.css';

type EmployeeForm = {
  employee_no: string; employee_name: string; email: string; phone: string; department: string;
  designation: string; salary_frequency: Employee['salary_frequency']; current_salary: string;
  salary_effective_from: string; joined_on: string; employment_status: Employee['employment_status']; photo_url: string;
};
const today = () => { const now = new Date(); return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`; };
const initialForm = (): EmployeeForm => ({ employee_no: '', employee_name: '', email: '', phone: '', department: '', designation: '', salary_frequency: 'MONTHLY', current_salary: '', salary_effective_from: today(), joined_on: '', employment_status: 'ACTIVE', photo_url: '' });
const errorText = (error: unknown) => (error as AxiosError<{ message?: string }>).response?.data?.message || (error instanceof Error ? error.message : 'The request could not be completed.');
const currency = (value: number | string, frequency: Employee['salary_frequency']) => `₹${Number(value || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}/${frequency === 'YEARLY' ? 'year' : frequency === 'DAILY' ? 'day' : 'month'}`;
const frequencyLabel = (frequency: Employee['salary_frequency']) => frequency === 'YEARLY' ? 'Yearly' : frequency === 'DAILY' ? 'Daily' : 'Monthly';
const apiOrigin = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api').replace(/\/api\/?$/, '');
const imageUrl = (value: string) => value.startsWith('blob:') || value.startsWith('data:') ? value : new URL(value, apiOrigin).toString();

const AddEmployee = () => {
  const navigate = useNavigate();
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [form, setForm] = useState<EmployeeForm>(initialForm);
  const [editingEmployee, setEditingEmployee] = useState<Employee | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState('');
  const [search, setSearch] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('');
  const [designationFilter, setDesignationFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const pageSize = 5;

  const loadEmployees = useCallback(async () => {
    try { const response = await getEmployees({ active: 'false' }); setEmployees(response.data.data || []); }
    catch (err) { setError(errorText(err)); }
    finally { setLoading(false); }
  }, []);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- retrieve employee rows when the page opens.
  useEffect(() => { void loadEmployees(); }, [loadEmployees]);
  useEffect(() => () => { if (photoPreview.startsWith('blob:')) URL.revokeObjectURL(photoPreview); }, [photoPreview]);

  const departments = useMemo(() => [...new Set(employees.map((employee) => employee.department).filter(Boolean))].sort(), [employees]);
  const designations = useMemo(() => [...new Set(employees.filter((employee) => !departmentFilter || employee.department === departmentFilter).map((employee) => employee.designation).filter(Boolean))].sort(), [employees, departmentFilter]);
  const filteredEmployees = useMemo(() => employees.filter((employee) => {
    const fullName = employee.full_name || `${employee.first_name} ${employee.last_name || ''}`;
    return (!search || `${employee.employee_no} ${fullName}`.toLowerCase().includes(search.toLowerCase()))
      && (!departmentFilter || employee.department === departmentFilter)
      && (!designationFilter || employee.designation === designationFilter)
      && (!statusFilter || employee.employment_status === statusFilter);
  }), [employees, search, departmentFilter, designationFilter, statusFilter]);
  const pages = Math.ceil(filteredEmployees.length / pageSize);
  const visibleEmployees = filteredEmployees.slice((page - 1) * pageSize, page * pageSize);

  const resetModal = () => {
    setEditingEmployee(null); setModalOpen(false); setForm(initialForm()); setPhotoFile(null); setPhotoPreview('');
  };
  const openAdd = () => { resetModal(); setModalOpen(true); setError(''); setNotice(''); };
  const startEdit = (employee: Employee) => {
    setEditingEmployee(employee);
    setModalOpen(true);
    setForm({
      employee_no: employee.employee_no,
      employee_name: employee.full_name || `${employee.first_name} ${employee.last_name || ''}`.trim(),
      email: employee.email || '', phone: employee.phone || '', department: employee.department || '', designation: employee.designation || '',
      salary_frequency: employee.salary_frequency || 'MONTHLY', current_salary: String(employee.current_salary),
      salary_effective_from: employee.salary_effective_from || '', joined_on: employee.joined_on || '',
      employment_status: employee.employment_status, photo_url: employee.photo_url || '',
    });
    setPhotoFile(null); setPhotoPreview(''); setError(''); setNotice('');
  };
  const handlePhoto = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024) {
      setError('Choose a JPEG, PNG, or WebP photo under 5 MB.'); event.target.value = ''; return;
    }
    setError(''); setPhotoFile(file); setPhotoPreview(URL.createObjectURL(file));
  };
  const submit = async (event: FormEvent) => {
    event.preventDefault(); setSaving(true); setError(''); setNotice('');
    try {
      let photoUrl = form.photo_url;
      if (photoFile) {
        const upload = await uploadEmployeePhoto(photoFile);
        photoUrl = upload.data.data.photo_url;
      }
      const nameParts = form.employee_name.trim().split(/\s+/);
      const first_name = nameParts.shift() || '';
      const last_name = nameParts.join(' ');
      const payload: Record<string, unknown> = {
        employee_no: form.employee_no.trim(), first_name, last_name, email: form.email.trim(), phone: form.phone.trim(),
        department: form.department.trim(), designation: form.designation.trim(), employment_status: form.employment_status,
        joined_on: form.joined_on || null, photo_url: photoUrl || null,
      };
      if (!editingEmployee?.has_salary_increments) {
        payload.current_salary = Number(form.current_salary);
        payload.salary_frequency = form.salary_frequency;
        payload.salary_effective_from = form.salary_effective_from || null;
      }
      if (editingEmployee) await updateEmployee(editingEmployee.id, payload);
      else await createEmployee(payload);
      setNotice(editingEmployee ? 'Employee details updated.' : 'Employee added successfully.');
      resetModal(); await loadEmployees();
    } catch (err) { setError(errorText(err)); }
    finally { setSaving(false); }
  };
  const toggleStatus = async (employee: Employee) => {
    setSaving(true); setError(''); setNotice('');
    try {
      await updateEmployee(employee.id, { employment_status: employee.employment_status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE' });
      setNotice(`${employee.full_name || employee.first_name} is now ${employee.employment_status === 'ACTIVE' ? 'inactive' : 'active'}.`);
      await loadEmployees();
    } catch (err) { setError(errorText(err)); }
    finally { setSaving(false); }
  };

  return <main className="add-employee-page">
    <header className="add-employee-heading"><div><span className="salary-details-eyebrow">HUMAN RESOURCES</span><h1>Employee</h1><p>Manage employee identity, employment details, and current salary configuration.</p></div><button className="add-employee-primary add-employee-open" onClick={openAdd}>＋ &nbsp; Add employee</button></header>
    {error && !modalOpen && <div className="add-employee-alert is-error" role="alert">{error}<button onClick={() => setError('')} aria-label="Dismiss error">×</button></div>}
    {notice && <div className="add-employee-alert" role="status">{notice}<button onClick={() => setNotice('')} aria-label="Dismiss message">×</button></div>}

    <section className="add-employee-list">
      <div className="add-employee-filters">
        <label className="add-employee-search"><span aria-hidden="true">⌕</span><input value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} placeholder="Search employee number or name…" aria-label="Search employee number or name" /></label>
        <label>Department<select value={departmentFilter} onChange={(event) => { setDepartmentFilter(event.target.value); setDesignationFilter(''); setPage(1); }}><option value="">All departments</option>{departments.map((value) => <option key={value}>{value}</option>)}</select></label>
        <label>Designation<select value={designationFilter} onChange={(event) => { setDesignationFilter(event.target.value); setPage(1); }}><option value="">All designations</option>{designations.map((value) => <option key={value}>{value}</option>)}</select></label>
        <label>Status<select value={statusFilter} onChange={(event) => { setStatusFilter(event.target.value); setPage(1); }}><option value="">All statuses</option><option value="ACTIVE">Active</option><option value="INACTIVE">Inactive</option></select></label>
      </div>
      <div className="add-employee-table-wrap"><table><thead><tr><th>Employee photo</th><th>Employee number</th><th>Employee name</th><th>Department</th><th>Designation</th><th>Salary</th><th>Status</th><th>Actions</th></tr></thead><tbody>
        {loading ? <tr><td className="add-employee-empty" colSpan={8}>Loading employee records…</td></tr> : visibleEmployees.length ? visibleEmployees.map((employee) => {
          const fullName = employee.full_name || `${employee.first_name} ${employee.last_name || ''}`.trim();
          const initials = fullName.split(/\s+/).map((part) => part[0]).join('').slice(0, 2).toUpperCase();
          return <tr key={employee.id}><td>{employee.photo_url ? <img className="add-employee-avatar" src={imageUrl(employee.photo_url)} alt={`${fullName} profile`} /> : <span className="add-employee-avatar add-employee-initials">{initials}</span>}</td><td><strong>{employee.employee_no}</strong></td><td>{fullName}</td><td>{employee.department}</td><td>{employee.designation}</td><td><strong>{currency(employee.current_salary, employee.salary_frequency)}</strong></td><td><span className={`add-employee-status ${employee.employment_status === 'ACTIVE' ? 'is-active' : 'is-inactive'}`}>{employee.employment_status === 'ACTIVE' ? 'Active' : 'Inactive'}</span></td><td><div className="add-employee-row-actions"><button type="button" onClick={() => navigate(`/admin/employee-salary-details?employee=${employee.id}`)}>View</button><button type="button" onClick={() => startEdit(employee)}>✎ Edit</button><button type="button" className="is-status-action" disabled={saving} onClick={() => void toggleStatus(employee)}>{employee.employment_status === 'ACTIVE' ? 'Deactivate' : 'Activate'}</button></div></td></tr>;
        }) : <tr><td className="add-employee-empty" colSpan={8}>{employees.length ? 'No employees match these filters.' : 'No employee records yet. Add an employee to get started.'}</td></tr>}
      </tbody></table></div>
      <footer className="add-employee-pagination"><span>Page {pages ? page : 0} of {pages} · {filteredEmployees.length} records</span><div><button disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button><button disabled={page >= pages} onClick={() => setPage(page + 1)}>Next</button></div></footer>
    </section>

    {modalOpen && <div className="add-employee-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget && !saving) { resetModal(); setError(''); } }}>
      <form className="add-employee-modal" onSubmit={submit}>
        <header><div><span className="salary-details-eyebrow">{editingEmployee ? 'EDIT EMPLOYEE' : 'NEW EMPLOYEE'}</span><h2>{editingEmployee ? 'Edit employee' : 'Add employee'}</h2></div><button type="button" onClick={() => { resetModal(); setError(''); }} aria-label="Close" disabled={saving}>×</button></header>
        {error && <div className="add-employee-alert is-error" role="alert">{error}</div>}
        <div className="add-employee-photo-field"><div className="add-employee-photo-preview">{photoPreview || form.photo_url ? <img src={photoPreview || imageUrl(form.photo_url)} alt="Employee profile preview" /> : <span>{form.employee_name.trim() ? form.employee_name.trim().split(/\s+/).map((part) => part[0]).join('').slice(0, 2).toUpperCase() : '—'}</span>}</div><div><strong>Employee photo</strong><small>Upload a JPG, PNG, or WebP image up to 5 MB.</small><label className="add-employee-photo-button">Choose photo<input type="file" accept="image/jpeg,image/png,image/webp" onChange={handlePhoto} /></label>{photoFile && <small className="add-employee-file-name">{photoFile.name}</small>}</div></div>
        <label className="add-employee-field">Employee number<input required maxLength={30} value={form.employee_no} onChange={(event) => setForm({ ...form, employee_no: event.target.value })} /></label>
        <label className="add-employee-field">Employee name<input required maxLength={201} value={form.employee_name} onChange={(event) => setForm({ ...form, employee_name: event.target.value })} /></label>
        <div className="add-employee-suggest-grid"><label className="add-employee-field">Department<input required maxLength={100} list="employee-departments" placeholder="Search or add department" value={form.department} onChange={(event) => setForm({ ...form, department: event.target.value })} /><datalist id="employee-departments">{departments.map((value) => <option key={value} value={value} />)}</datalist><small>Choose an existing value or type a new one.</small></label><label className="add-employee-field">Designation<input required maxLength={100} list="employee-designations" placeholder="Search or add designation" value={form.designation} onChange={(event) => setForm({ ...form, designation: event.target.value })} /><datalist id="employee-designations">{designations.map((value) => <option key={value} value={value} />)}</datalist><small>Choose an existing value or type a new one.</small></label></div>
        <section className="add-employee-salary-fields"><label className="add-employee-field">Salary frequency<select disabled={Boolean(editingEmployee?.has_salary_increments)} value={form.salary_frequency} onChange={(event) => setForm({ ...form, salary_frequency: event.target.value as EmployeeForm['salary_frequency'] })}><option value="MONTHLY">Monthly</option><option value="YEARLY">Yearly</option><option value="DAILY">Daily</option></select></label><label className="add-employee-field">{frequencyLabel(form.salary_frequency)} salary amount<input required type="number" min="0.01" step="0.01" disabled={Boolean(editingEmployee?.has_salary_increments)} value={form.current_salary} onChange={(event) => setForm({ ...form, current_salary: event.target.value })} /></label><label className="add-employee-field">Effective from<input required={!editingEmployee} type="date" disabled={Boolean(editingEmployee?.has_salary_increments)} value={form.salary_effective_from} onChange={(event) => setForm({ ...form, salary_effective_from: event.target.value })} /></label>{editingEmployee?.has_salary_increments && <small className="add-employee-salary-note">This employee has salary history. Add changes from Employee Salary Details to preserve effective-dated increments.</small>}</section>
        <div className="add-employee-suggest-grid add-employee-contact-fields"><label className="add-employee-field">Email<input type="email" maxLength={254} value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} /></label><label className="add-employee-field">Phone<input maxLength={20} value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} /></label><label className="add-employee-field">Joining date<input type="date" value={form.joined_on} onChange={(event) => setForm({ ...form, joined_on: event.target.value })} /></label></div>
        <label className="add-employee-field add-employee-status-field">Status<select value={form.employment_status} onChange={(event) => setForm({ ...form, employment_status: event.target.value as EmployeeForm['employment_status'] })}><option value="ACTIVE">Active</option><option value="INACTIVE">Inactive</option></select></label>
        <footer className="add-employee-modal-actions"><button type="button" className="add-employee-cancel" onClick={() => { resetModal(); setError(''); }} disabled={saving}>Cancel</button><button className="add-employee-primary" disabled={saving}>{saving ? 'Saving…' : editingEmployee ? 'Save changes' : 'Save employee'}</button></footer>
      </form>
    </div>}
  </main>;
};

export default AddEmployee;
