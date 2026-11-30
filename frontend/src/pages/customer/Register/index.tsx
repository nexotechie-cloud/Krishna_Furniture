import { useState } from 'react';
import type { FormEvent } from 'react';
import type { AxiosError } from 'axios';
import { NavLink, useNavigate } from 'react-router-dom';
import api from '../../../api/axios';
import AuthPage from '../layout/AuthPage';
import '../layout/auth.css';

const Register = () => {
  const [showPassword, setShowPassword] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const navigate = useNavigate();

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting) return;
    const form = new FormData(event.currentTarget);
    const password = String(form.get('password') || '');
    if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) {
      setFeedback('Password must include at least one letter and one number.');
      return;
    }
    setSubmitting(true);
    setFeedback('');
    try {
      await api.post('/auth/register', {
        fullName: String(form.get('name') || '').trim(),
        email: String(form.get('email') || '').trim(),
        password,
      });
      navigate('/customer/login', { replace: true, state: { registered: true } });
    } catch (error) {
      const axiosError = error as AxiosError<{ message?: string }>;
      setFeedback(axiosError.response?.data?.message || 'Unable to create your account. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return <AuthPage>
    <span className="customer-auth__eyebrow">WELCOME TO KRISHNA</span>
    <h1 className="customer-auth__title">Create your account</h1>
    <p className="customer-auth__subtitle">Access your orders, configurations, and updates.</p>
    <nav className="customer-auth__tabs" aria-label="Account pages"><NavLink to="/customer/login">Login</NavLink><NavLink to="/customer/register">Register</NavLink></nav>
    <form className="customer-auth__form" onSubmit={handleSubmit}>
      <label className="customer-auth__field">Full name<input className="customer-auth__input" name="name" type="text" placeholder="Your full name" autoComplete="name" minLength={2} maxLength={150} required /></label>
      <label className="customer-auth__field">Email address<input className="customer-auth__input" name="email" type="email" placeholder="name@example.com" autoComplete="email" maxLength={254} required /></label>
      <label className="customer-auth__field">Password<span className="customer-auth__input-wrap"><input className="customer-auth__input customer-auth__input--password" name="password" type={showPassword ? 'text' : 'password'} placeholder="At least 10 characters with a number" autoComplete="new-password" minLength={10} maxLength={128} required /><button className="customer-auth__toggle" type="button" onClick={() => setShowPassword(value => !value)} aria-label={showPassword ? 'Hide password' : 'Show password'}>{showPassword ? 'Hide' : 'Show'}</button></span></label>
      <button className="customer-auth__submit" type="submit" disabled={submitting}>{submitting ? 'Creating account…' : 'Register'} <span aria-hidden="true">→</span></button>
    </form>
    {feedback && <p className="customer-auth__feedback" role="alert">{feedback}</p>}
    {/* <p className="customer-auth__demo">Your password is securely hashed before it is stored.</p> */}
  </AuthPage>;
};

export default Register;
