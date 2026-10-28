import { useState, useEffect } from 'react';
import type { CSSProperties, FormEvent } from 'react';
import Button from '../../../../components/common/Button';
import Modal from '../../../../components/common/Modal';
import type { User, UserPayload } from '../../../../types';

const roleOptions = ['Administrator', 'Pricing Manager', 'Catalog Manager'];
const statusOptions = ['Active', 'Inactive'];

interface FormState {
  full_name: string;
  username: string;
  email: string;
  contact_number: string;
  role: string;
  account_status: string;
  password: string;
  confirm_password: string;
  [key: string]: string;
}

interface FormErrors {
  [key: string]: string;
}

const initialState: FormState = {
  full_name: '', username: '', email: '', contact_number: '',
  role: 'Administrator', account_status: 'Active', password: '', confirm_password: '',
};

interface UserFormModalProps {
  open: boolean;
  mode: 'add' | 'edit';
  initialData: User | null;
  onClose: () => void;
  onSubmit: (payload: UserPayload) => void;
}

const UserFormModal = ({ open, mode, initialData, onClose, onSubmit }: UserFormModalProps) => {
  const [form, setForm] = useState<FormState>(initialState);
  const [errors, setErrors] = useState<FormErrors>({});
  const [submitting, setSubmitting] = useState(false);

  /* eslint-disable react-hooks/set-state-in-effect -- form is intentionally re-synced to initialData whenever the modal opens */
  useEffect(() => {
    if (!open) return;
    if (mode === 'add' || !initialData) {
      setForm(initialState);
      setErrors({});
      return;
    }
    const full_name = `${initialData.first_name || ''} ${initialData.last_name || ''}`.trim() || initialData.name || '';
    setForm({
      full_name,
      username: initialData.username || '',
      email: initialData.email || '',
      contact_number: initialData.contact_number || '',
      role: initialData.role || 'Administrator',
      account_status: initialData.status || 'Active',
      password: '',
      confirm_password: '',
    });
    setErrors({});
  }, [open, mode, initialData]);
  /* eslint-enable react-hooks/set-state-in-effect */

  const handleInputChange = (key: string, value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (errors[key]) setErrors((prev) => ({ ...prev, [key]: '' }));
  };

  const validate = () => {
    const e: FormErrors = {};
    if (!form.full_name.trim()) e.full_name = 'Full name is required';
    if (!form.username.trim()) e.username = 'Username is required';
    if (!form.email.trim()) e.email = 'Email is required';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) e.email = 'Invalid email format';
    if (mode === 'add') {
      if (!form.password) e.password = 'Password is required';
      if (!form.confirm_password) e.confirm_password = 'Confirm password is required';
      if (form.password && form.password !== form.confirm_password) e.confirm_password = 'Passwords do not match';
    }
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSubmit = (evt: FormEvent<HTMLFormElement>) => {
    evt.preventDefault();
    if (!validate()) return;
    setSubmitting(true);
    const payload: UserPayload = {
      username: form.username,
      email: form.email,
      phone: form.contact_number,
      first_name: form.full_name.split(' ')[0],
      last_name: form.full_name.split(' ').slice(1).join(' ') || '',
      role_name: form.role,
      is_active: form.account_status === 'Active',
    };
    if (mode === 'add') payload.password = form.password;
    else if (form.password) payload.password = form.password;
    onSubmit(payload);
    setSubmitting(false);
  };
const field = (label: string, type: string, key: string, placeholder: string, colSpan = 1) => {
    const inputStyle: CSSProperties = { width: '100%', padding: '10px 14px', border: '1px solid #e5e4e7', borderRadius: '8px', fontSize: '14px', boxSizing: 'border-box' };
    return (
      <div key={key} style={{ gridColumn: colSpan === 2 ? 'span 2' : 'auto' }}>
        <label style={{ display: 'block', fontSize: '13px', fontWeight: '600', color: '#333', marginBottom: '6px' }}>{label}</label>
        <input type={type} value={form[key] || ''} onChange={(e) => handleInputChange(key, e.target.value)} placeholder={placeholder} style={inputStyle} />
        {errors[key] && <span style={{ color: '#dc2626', fontSize: '12px', marginTop: '4px', display: 'block' }}>{errors[key]}</span>}
      </div>
    );
  };

  const selectField = (label: string, key: string, options: string[]) => (
    <div style={{ gridColumn: 'auto' }}>
      <label style={{ display: 'block', fontSize: '13px', fontWeight: '600', color: '#333', marginBottom: '6px' }}>{label}</label>
      <select value={form[key]} onChange={(e) => handleInputChange(key, e.target.value)} style={{ width: '100%', padding: '10px 14px', border: '1px solid #e5e4e7', borderRadius: '8px', fontSize: '14px', background: '#fff', color: '#333', cursor: 'pointer' }}>
        {options.map((o) => <option key={o} value={o}>{o}</option>)}
      </select>
    </div>
  );

  const showPassword = mode === 'add' || form.password;

  return (
    <Modal open={open} onClose={onClose} title={mode === 'add' ? 'Create User' : 'Edit User'}>
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
          {field('Full Name', 'text', 'full_name', 'e.g. John Doe')}
          {field('Username', 'text', 'username', 'e.g. jdoe')}
          <div style={{ gridColumn: 'span 2' }}>{field('Email', 'email', 'email', 'e.g. john@example.com', 2)}</div>
          {field('Contact Number', 'tel', 'contact_number', 'e.g. +1 234 567 890')}
          {selectField('Role', 'role', roleOptions)}
          {selectField('Account Status', 'account_status', statusOptions)}
          {showPassword && <>{field('Password', 'password', 'password', '••••••••')}{field('Confirm Password', 'password', 'confirm_password', '••••••••')}</>}
        </div>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '8px' }}>
          <Button variant="ghost" onClick={onClose} disabled={submitting}>Cancel</Button>
          <Button variant="primary" type="submit" disabled={submitting}>{mode === 'add' ? 'Create User' : 'Save Changes'}</Button>
        </div>
      </form>
    </Modal>
  );
};

export default UserFormModal;