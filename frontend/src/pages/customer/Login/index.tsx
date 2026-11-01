import { useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import AuthPage from '../layout/AuthPage';
import '../layout/auth.css';

const Login = () => {
  const [showPassword, setShowPassword] = useState(false);
  const location = useLocation();
  const state = location.state as { registered?: boolean } | null;

  return <AuthPage>
    <span className="customer-auth__eyebrow">WELCOME TO KRISHNA</span>
    <h1 className="customer-auth__title">Good to see you again</h1>
    <p className="customer-auth__subtitle">Access your orders, configurations, and updates.</p>
    <nav className="customer-auth__tabs" aria-label="Account pages"><NavLink to="/customer/login">Login</NavLink><NavLink to="/customer/register">Register</NavLink></nav>
    {state?.registered && <p className="customer-auth__feedback" role="status">Account created. Login will be enabled later.</p>}
    <form className="customer-auth__form" onSubmit={event => event.preventDefault()}>
      <label className="customer-auth__field">Email address<input className="customer-auth__input" name="email" type="email" placeholder="name@example.com" autoComplete="email" /></label>
      <label className="customer-auth__field">Password<span className="customer-auth__input-wrap"><input className="customer-auth__input customer-auth__input--password" name="password" type={showPassword ? 'text' : 'password'} placeholder="Password" autoComplete="current-password" /><button className="customer-auth__toggle" type="button" onClick={() => setShowPassword(value => !value)} aria-label={showPassword ? 'Hide password' : 'Show password'}>{showPassword ? 'Hide' : 'Show'}</button></span></label>
      <button className="customer-auth__submit" type="button" disabled>Login <span aria-hidden="true">→</span></button>
      <div className="customer-auth__form-links"><Link to="/customer/forgot-password">Forgot password?</Link></div>
    </form>
    <p className="customer-auth__feedback" role="note">Login is a visual placeholder for now.</p>
  </AuthPage>;
};

export default Login;
