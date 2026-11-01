import { useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import type { AxiosError } from 'axios';
import Button from '../../../../components/common/Button';
import Modal from '../../../../components/common/Modal';
import { getRoles } from '../../../../api/roleApi';
import { getUserRoles } from '../../../../api/userApi';
import type { Role, User, UserPayload } from '../../../../types';

interface Props {
  open: boolean;
  mode: 'add' | 'edit';
  initialData: User | null;
  onClose: () => void;
  onSubmit: (payload: UserPayload) => Promise<void>;
}

interface UserForm {
  full_name: string;
  username: string;
  email: string;
  contact_number: string;
  account_status: 'Active' | 'Inactive';
  password: string;
  confirm_password: string;
}

const emptyForm: UserForm = {
  full_name: '', username: '', email: '', contact_number: '',
  account_status: 'Active', password: '', confirm_password: '',
};

const UserFormModal = ({ open, mode, initialData, onClose, onSubmit }: Props) => {
  const [form, setForm] = useState<UserForm>(mode === 'edit' && initialData ? {
    full_name: `${initialData.first_name || ''} ${initialData.last_name || ''}`.trim() || initialData.name || '',
    username: initialData.username || '',
    email: initialData.email || '',
    contact_number: initialData.contact_number || initialData.phone || '',
    account_status: initialData.is_active === false || initialData.status === 'Inactive' ? 'Inactive' : 'Active',
    password: '',
    confirm_password: '',
  } : emptyForm);
  const [roles, setRoles] = useState<Role[]>([]);
  const [roleIds, setRoleIds] = useState<number[]>([]);
  const [tab, setTab] = useState<'details' | 'roles'>('details');
  const [roleSearch, setRoleSearch] = useState('');
  const [loadingRoles, setLoadingRoles] = useState(true);
  const [rolesError, setRolesError] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    let active = true;
    Promise.all([
      getRoles(),
      mode === 'edit' && initialData?.id != null
        ? getUserRoles(initialData.id)
        : Promise.resolve(null),
    ]).then(([roleResponse, assigned]) => {
      if (!roleResponse.data.success || (assigned && !assigned.data.success)) {
        throw new Error(roleResponse.data.message || assigned?.data.message || 'Unable to load roles');
      }
      if (!active) return;
      setRoles(roleResponse.data.data || []);
      if (assigned) setRoleIds(assigned.data.data.flatMap(role => role.id == null ? [] : [role.id]));
    }).catch((error: unknown) => {
      if (!active) return;
      const axiosError = error as AxiosError<{ message?: string }>;
      setRolesError(axiosError.response?.data?.message || (error instanceof Error ? error.message : 'Unable to load roles'));
    }).finally(() => {
      if (active) setLoadingRoles(false);
    });

    return () => { active = false; };
  }, [open, mode, initialData]);

  const selectedSet = useMemo(() => new Set(roleIds), [roleIds]);
  const filteredRoles = useMemo(() => {
    const term = roleSearch.trim().toLowerCase();
    if (!term) return roles;
    return roles.filter(role => `${role.display_name || ''} ${role.name || ''} ${role.description || ''}`.toLowerCase().includes(term));
  }, [roles, roleSearch]);
  const filteredIds = filteredRoles.flatMap(role => role.id == null ? [] : [role.id]);
  const visibleAllSelected = filteredIds.length > 0 && filteredIds.every(id => selectedSet.has(id));

  const updateForm = <K extends keyof UserForm>(key: K, value: UserForm[K]) => {
    setForm(current => ({ ...current, [key]: value }));
    setErrors(current => ({ ...current, [key]: '' }));
  };

  const toggleRole = (id: number) => setRoleIds(ids =>
    ids.includes(id) ? ids.filter(value => value !== id) : [...ids, id]);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (loadingRoles || rolesError || submitting) return;
    const next: Record<string, string> = {};
    if (!form.full_name.trim()) next.full_name = 'Full name is required';
    if (!form.username.trim()) next.username = 'Username is required';
    if (!form.email.trim()) next.email = 'Email is required';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) next.email = 'Enter a valid email address';
    if (mode === 'add' && !form.password) next.password = 'Password is required';
    if ((mode === 'add' || form.password) && (form.password.length < 10 || form.password.length > 128 || !/[A-Za-z]/.test(form.password) || !/\d/.test(form.password))) next.password = 'Use 10–128 characters with at least one letter and one number';
    if ((mode === 'add' || form.password) && form.password !== form.confirm_password) next.confirm_password = 'Passwords do not match';
    setErrors(next);
    setSubmitError('');
    if (Object.keys(next).length) { setTab('details'); return; }

    const [first_name, ...last] = form.full_name.trim().split(/\s+/);
    setSubmitting(true);
    try {
      await onSubmit({
        username: form.username.trim(),
        email: form.email.trim(),
        phone: form.contact_number.trim(),
        first_name,
        last_name: last.join(' '),
        is_active: form.account_status === 'Active',
        role_ids: roleIds,
        ...(form.password ? { password: form.password } : {}),
      });
    } catch (error) {
      const axiosError = error as AxiosError<{ message?: string }>;
      setSubmitError(axiosError.response?.data?.message || (error instanceof Error ? error.message : 'Failed to save user. Please try again.'));
    } finally {
      setSubmitting(false);
    }
  };

  const inputStyle = { width: '100%', padding: 10, boxSizing: 'border-box' as const };

  return (
    <Modal open={open} onClose={onClose} title={mode === 'add' ? 'Create User' : 'Edit User'} size="large">
      <form className="master-form" onSubmit={submit}>
        <div className="master-tabs" role="tablist" aria-label="User form sections">
          <Button type="button" variant={tab === 'details' ? 'primary' : 'ghost'} onClick={() => setTab('details')}>Details</Button>
          <Button type="button" variant={tab === 'roles' ? 'primary' : 'ghost'} onClick={() => setTab('roles')}>Roles ({loadingRoles ? 'Loading…' : roleIds.length})</Button>
        </div>
        {submitError && <p className="master-form-error" role="alert">{submitError}</p>}

        {tab === 'details' ? (
          <div className="master-form-grid">
            <label>Full Name<input autoComplete="name" value={form.full_name} maxLength={201} onChange={event => updateForm('full_name', event.target.value)} style={inputStyle} />{errors.full_name && <small className="field-error">{errors.full_name}</small>}</label>
            <label>Username<input autoComplete="username" value={form.username} maxLength={100} onChange={event => updateForm('username', event.target.value)} style={inputStyle} />{errors.username && <small className="field-error">{errors.username}</small>}</label>
            <label className="master-form-span">Email<input type="email" autoComplete="email" value={form.email} maxLength={254} onChange={event => updateForm('email', event.target.value)} style={inputStyle} />{errors.email && <small className="field-error">{errors.email}</small>}</label>
            <label>Contact Number<input type="tel" autoComplete="tel" value={form.contact_number} maxLength={20} onChange={event => updateForm('contact_number', event.target.value)} style={inputStyle} /></label>
            <label>Account Status<select value={form.account_status} onChange={event => updateForm('account_status', event.target.value as UserForm['account_status'])} style={inputStyle}><option value="Active">Active</option><option value="Inactive">Inactive</option></select></label>
            {(mode === 'add' || form.password) && <>
              <label>Password<input type="password" autoComplete={mode === 'add' ? 'new-password' : 'new-password'} value={form.password} onChange={event => updateForm('password', event.target.value)} style={inputStyle} />{errors.password && <small className="field-error">{errors.password}</small>}</label>
              <label>Confirm Password<input type="password" autoComplete="new-password" value={form.confirm_password} onChange={event => updateForm('confirm_password', event.target.value)} style={inputStyle} />{errors.confirm_password && <small className="field-error">{errors.confirm_password}</small>}</label>
            </>}
            {mode === 'edit' && !form.password && <p className="master-form-muted master-form-span">Leave password blank to keep the current password.</p>}
          </div>
        ) : (
          <section className="permission-panel" aria-label="User role assignments">
            {loadingRoles && <p className="master-form-muted">Loading roles…</p>}
            {rolesError && <p className="master-form-error" role="alert">{rolesError}</p>}
            {!loadingRoles && !rolesError && roles.length === 0 && <p className="master-form-muted">No roles are available. Create a role in Role Master first.</p>}
            {!loadingRoles && !rolesError && roles.length > 0 && <>
              <div className="permission-toolbar">
                <label className="permission-search-label"><span>Search roles</span><input type="search" value={roleSearch} onChange={event => setRoleSearch(event.target.value)} placeholder="Search by role name" /></label>
                <div className="permission-actions"><span>{roleIds.length} of {roles.length} selected</span><Button type="button" variant="ghost" onClick={() => setRoleIds(ids => {
                  const next = new Set(ids);
                  filteredIds.forEach(id => visibleAllSelected ? next.delete(id) : next.add(id));
                  return [...next];
                })}>{visibleAllSelected ? (roleSearch ? 'Deselect Results' : 'Deselect All') : (roleSearch ? 'Select Results' : 'Select All')}</Button></div>
              </div>
              <div className="role-selection-list">
                {filteredRoles.length ? filteredRoles.map(role => role.id != null && <label className="role-selection-item" key={role.id}>
                  <input type="checkbox" checked={selectedSet.has(role.id)} onChange={() => toggleRole(role.id!)} />
                  <span><strong>{role.display_name || role.name}</strong><small>{role.name}{role.description ? ` · ${role.description}` : ''}</small></span>
                </label>) : <p className="master-form-muted">No roles match “{roleSearch}”.</p>}
              </div>
            </>}
          </section>
        )}

        <div className="master-form-footer">
          <Button type="button" variant="ghost" onClick={onClose} disabled={submitting}>Cancel</Button>
          <Button variant="primary" type="submit" disabled={submitting || loadingRoles || Boolean(rolesError)}>{submitting ? 'Saving…' : mode === 'add' ? 'Create User' : 'Save Changes'}</Button>
        </div>
      </form>
    </Modal>
  );
};

export default UserFormModal;
