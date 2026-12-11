import { useEffect, useState } from 'react';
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
      if (assigned) setRoleIds(assigned.data.data.map(role => role.id).filter((id): id is number => id != null));
    }).catch((error: unknown) => {
      if (!active) return;
      const axiosError = error as AxiosError<{ message?: string }>;
      setRolesError(axiosError.response?.data?.message || (error instanceof Error ? error.message : 'Unable to load roles'));
    }).finally(() => {
      if (active) setLoadingRoles(false);
    });

    return () => { active = false; };
  }, [open, mode, initialData]);

  const updateForm = <K extends keyof UserForm>(key: K, value: UserForm[K]) => {
    setForm(current => ({ ...current, [key]: value }));
    setErrors(current => ({ ...current, [key]: '' }));
  };

  const selectedRoles = roles.filter(role => role.id != null && roleIds.includes(role.id));
  const internal = selectedRoles.some(role => role.name?.toLowerCase() !== 'customer');

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (loadingRoles || rolesError || submitting) return;
    const next: Record<string, string> = {};
    if (!form.full_name.trim()) next.full_name = 'Full name is required';
    if (!/^(?:\d{10}|\+\d{7,15})$/.test(form.contact_number.trim().replace(/[\s()-]/g, ''))) next.contact_number = 'Enter a valid phone number';
    if (!roleIds.length) next.roles = 'Select at least one role';
    if (internal && !form.username.trim()) next.username = 'Username is required for internal users';
    if (internal && !form.email.trim()) next.email = 'Email is required for internal users';
    else if (form.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) next.email = 'Enter a valid email address';
    if (internal && mode === 'add' && !form.password) next.password = 'Password is required for internal users';
    if (internal && (mode === 'add' || form.password) && (form.password.length < 10 || form.password.length > 128 || !/[A-Za-z]/.test(form.password) || !/\d/.test(form.password))) next.password = 'Use 10–128 characters with at least one letter and one number';
    if ((internal && (mode === 'add' || form.password)) && form.password !== form.confirm_password) next.confirm_password = 'Passwords do not match';
    setErrors(next);
    setSubmitError('');
    if (Object.keys(next).length) return;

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
    <Modal open={open} onClose={onClose} title={mode === 'add' ? 'Create User' : 'Edit User'} size="large" className="master-dialog">
      <form className="master-form" onSubmit={submit}>
        {submitError && <p className="master-form-error" role="alert">{submitError}</p>}

          <div className="master-form-grid">
            <label>Role(s)<select value="" onChange={event => { const id = Number(event.target.value); if (id && !roleIds.includes(id)) setRoleIds(current => [...current, id]); }} disabled={loadingRoles || Boolean(rolesError)}>
              <option value="">{loadingRoles ? 'Loading roles…' : rolesError ? 'Roles unavailable' : 'Select a role'}</option>
              {roles.filter(role => role.id != null && !roleIds.includes(role.id)).map(role => <option key={role.id} value={role.id}>{role.display_name || role.name}</option>)}
            </select><div className="user-role-chips">{selectedRoles.map(role => <button type="button" key={role.id} className="user-role-chip" onClick={() => setRoleIds(ids => ids.filter(id => id !== role.id))}>{role.display_name || role.name} ×</button>)}</div>{errors.roles && <small className="field-error">{errors.roles}</small>}{rolesError && <small className="field-error" role="alert">{rolesError}</small>}{!loadingRoles && !rolesError && roles.length === 0 && <small className="master-form-muted">Create a role in Role Master first.</small>}</label>
            <label>Full Name<input autoComplete="name" value={form.full_name} maxLength={201} onChange={event => updateForm('full_name', event.target.value)} style={inputStyle} />{errors.full_name && <small className="field-error">{errors.full_name}</small>}</label>
            {internal && <label>Username<input autoComplete="username" value={form.username} maxLength={100} onChange={event => updateForm('username', event.target.value)} style={inputStyle} />{errors.username && <small className="field-error">{errors.username}</small>}</label>}
            {internal && <label className="master-form-span">Email Address<input type="email" autoComplete="email" value={form.email} maxLength={254} onChange={event => updateForm('email', event.target.value)} style={inputStyle} />{errors.email && <small className="field-error">{errors.email}</small>}</label>}
            <label>Phone Number<input type="tel" autoComplete="tel" value={form.contact_number} maxLength={20} onChange={event => updateForm('contact_number', event.target.value)} style={inputStyle} />{errors.contact_number && <small className="field-error">{errors.contact_number}</small>}</label>

            <label>Account Status<select value={form.account_status} onChange={event => updateForm('account_status', event.target.value as UserForm['account_status'])} style={inputStyle}><option value="Active">Active</option><option value="Inactive">Inactive</option></select></label>
            {internal && (mode === 'add' || form.password) && <>
              <label>Password<input type="password" autoComplete={mode === 'add' ? 'new-password' : 'new-password'} value={form.password} onChange={event => updateForm('password', event.target.value)} style={inputStyle} />{errors.password && <small className="field-error">{errors.password}</small>}</label>
              <label>Confirm Password<input type="password" autoComplete="new-password" value={form.confirm_password} onChange={event => updateForm('confirm_password', event.target.value)} style={inputStyle} />{errors.confirm_password && <small className="field-error">{errors.confirm_password}</small>}</label>
            </>}
            {mode === 'edit' && !form.password && <p className="master-form-muted master-form-span">Leave password blank to keep the current password.</p>}
          </div>

        <div className="master-form-footer">
          <Button type="button" variant="ghost" onClick={onClose} disabled={submitting}>Cancel</Button>
          <Button variant="primary" type="submit" disabled={submitting || loadingRoles || Boolean(rolesError)}>{submitting ? 'Saving…' : mode === 'add' ? 'Create User' : 'Save Changes'}</Button>
        </div>
      </form>
    </Modal>
  );
};

export default UserFormModal;
