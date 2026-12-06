import { useState } from 'react';
import type { FormEvent } from 'react';
import type { AxiosError } from 'axios';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import api from '../../api/axios';
import { useAuth } from '../../auth/AuthContext';
import '../customer/layout/auth.css';
import './Login.css';

const AdminLogin = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [feedback, setFeedback] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const { refreshAuth } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting) return;
    setSubmitting(true); setFeedback('');
    try {
      await api.post('/auth/login', { email, password });
      const current = await refreshAuth();
      if (!current?.roles.some(role => role.toLowerCase() !== 'customer')) {
        await api.post('/auth/logout');
        await refreshAuth();
        setFeedback('This account cannot access the admin panel.');
        return;
      }
      const requested = (location.state as { from?: string } | null)?.from;
      navigate(requested?.startsWith('/admin/') ? requested : '/admin/dashboard', { replace: true });
    } catch (error) {
      const axiosError = error as AxiosError<{ message?: string }>;
      setFeedback(axiosError.response?.data?.message || 'Unable to log in. Check your email and password.');
    } finally { setSubmitting(false); }
  };

  return <main className="admin-login"><section className="admin-login__panel">
    <Link className="admin-login__brand" to="/admin/login"><span>K</span><strong>KRISHNA <small>ADMIN CONSOLE</small></strong></Link>
    <span className="customer-auth__eyebrow">KRISHNA FURNITURES</span>
    <h1 className="customer-auth__title">Admin sign in</h1>
    <p className="customer-auth__subtitle">Administrators and employees use their assigned credentials.</p>
    <form className="customer-auth__form" onSubmit={submit}>
      <label className="customer-auth__field">Email<input className="customer-auth__input" type="email" autoComplete="username" required value={email} onChange={event => setEmail(event.target.value)} disabled={submitting} /></label>
      <label className="customer-auth__field">Password<input className="customer-auth__input" type="password" autoComplete="current-password" required value={password} onChange={event => setPassword(event.target.value)} disabled={submitting} /></label>
      <button className="customer-auth__submit" type="submit" disabled={submitting}>{submitting ? 'Signing in…' : 'Sign in'} <span aria-hidden="true">→</span></button>
    </form>
    {feedback && <p className="customer-auth__feedback" role="status">{feedback}</p>}
    <p><Link to="/">Return to customer website</Link></p>
  </section></main>;
};

export default AdminLogin;
