import { useState } from 'react';
import type { FormEvent } from 'react';
import type { AxiosError } from 'axios';
import api from '../../../api/axios';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import AuthPage from '../layout/AuthPage';
import '../layout/auth.css';

const Login = () => {
  const [showPassword, setShowPassword] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const state = location.state as { registered?: boolean } | null;

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting) return;
    const form = new FormData(event.currentTarget);
    setSubmitting(true); setFeedback('');
    try {
      const { data } = await api.post('/auth/login', { email: String(form.get('email') || '').trim(), password: String(form.get('password') || '') });
      const roles = (data.roles || []).map((role: string) => role.toLowerCase());
      if (!roles.some((role: string) => role.includes('customer'))) {
        await api.post('/auth/logout');
        setFeedback('Use a customer account to sign in here.');
        return;
      }
      window.dispatchEvent(new Event('customer-auth-change'));
      navigate('/', { replace: true });
    } catch (error) {
      const failure = error as AxiosError<{ message?: string }>;
      setFeedback(failure.response?.data?.message || 'Unable to log in. Please try again.');
    } finally { setSubmitting(false); }
  };

  return <AuthPage>
    <span className="customer-auth__eyebrow">WELCOME TO KRISHNA</span>
    <h1 className="customer-auth__title">Good to see you again</h1>
    <p className="customer-auth__subtitle">Access your orders, configurations, and updates.</p>
    <nav className="customer-auth__tabs" aria-label="Account pages"><NavLink to="/customer/login">Login</NavLink><NavLink to="/customer/register">Register</NavLink></nav>
    {state?.registered && <p className="customer-auth__feedback" role="status">Account created. Sign in to start your customer session.</p>}
    <form className="customer-auth__form" onSubmit={handleSubmit}>
      <label className="customer-auth__field">Email address<input className="customer-auth__input" name="email" type="email" placeholder="name@example.com" autoComplete="email" required /></label>
      <label className="customer-auth__field">Password<span className="customer-auth__input-wrap"><input className="customer-auth__input customer-auth__input--password" name="password" type={showPassword ? 'text' : 'password'} placeholder="Password" autoComplete="current-password" required /><button className="customer-auth__toggle" type="button" onClick={() => setShowPassword(value => !value)} aria-label={showPassword ? 'Hide password' : 'Show password'}>{showPassword ? 'Hide' : 'Show'}</button></span></label>
      <button className="customer-auth__submit" type="submit" disabled={submitting}>{submitting ? 'Signing in…' : 'Login'} <span aria-hidden="true">→</span></button>
      <div className="customer-auth__form-links"><Link to="/customer/forgot-password">Forgot password?</Link></div>
    </form>
    {feedback && <p className="customer-auth__feedback" role="alert">{feedback}</p>}
  </AuthPage>;
};

export default Login;
