
import api from '../../../api/axios';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useEffect, useRef, useState } from 'react';
import type { ClipboardEvent, KeyboardEvent, FormEvent } from 'react';
import type { AxiosError } from 'axios';
import { NavLink, useNavigate } from 'react-router-dom';
import api from '../../../api/axios';
import { useAuth } from '../../../auth/AuthContext';
import AuthPage from '../layout/AuthPage';
import '../layout/auth.css';

type OtpResponse = { message?: string; developmentOtp?: string; resendAfter?: number };
const Login = () => {
  const [showPassword, setShowPassword] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const state = location.state as { registered?: boolean } | null;
  const [countryCode, setCountryCode] = useState('+91');
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [step, setStep] = useState<'phone' | 'otp'>('phone');
  const [feedback, setFeedback] = useState('');
  const [developmentOtp, setDevelopmentOtp] = useState('');
  const [seconds, setSeconds] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const navigate = useNavigate();
  const { refreshAuth } = useAuth();

  useEffect(() => {
    if (seconds <= 0) return;
    const timer = window.setTimeout(() => setSeconds(value => value - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [seconds]);

  const requestOtp = async (resend = false) => {
    if (submitting) return;
    const digits = phone.replace(/\D/g, '');
    if (digits.length < 6 || digits.length > 14) { setFeedback('Enter a valid mobile number.'); return; }
    setSubmitting(true); setFeedback(''); setDevelopmentOtp('');
    try {
      const response = await api.post<OtpResponse>(resend ? '/auth/resend-otp' : '/auth/login/request-otp', {
        countryCode, phone: digits, ...(resend ? { purpose: 'login' } : {})
      });
      setStep('otp'); setOtp(''); setSeconds(response.data.resendAfter || 60);
      setDevelopmentOtp(import.meta.env.DEV ? response.data.developmentOtp || '' : '');
      setFeedback(response.data.message || 'Verification code sent.');
      window.setTimeout(() => inputRefs.current[0]?.focus(), 0);
    } catch (error) {
      const axiosError = error as AxiosError<{ message?: string }>;
      setFeedback(axiosError.response?.data?.message || 'Unable to send the verification code. Please try again.');
    } finally { setSubmitting(false); }
  };

  const verify = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting) return;
    if (otp.length !== 6) { setFeedback('Enter all six digits of the verification code.'); return; }
    setSubmitting(true); setFeedback('');
    try {
      await api.post('/auth/login/verify-otp', { countryCode, phone: phone.replace(/\D/g, ''), otp });
      await refreshAuth(); navigate('/account/orders', { replace: true });
    } catch (error) {
      const axiosError = error as AxiosError<{ message?: string }>;
      setFeedback(axiosError.response?.data?.message || 'Unable to verify this code. Please try again.');
    } finally { setSubmitting(false); }
  };

  const setDigit = (index: number, value: string) => {
    const digit = value.replace(/\D/g, '').slice(-1);
    const next = otp.split(''); next[index] = digit; setOtp(next.join('').slice(0, 6));
    if (digit && index < 5) inputRefs.current[index + 1]?.focus();
  };
  const pasteOtp = (event: ClipboardEvent<HTMLInputElement>) => {
    const pasted = event.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (!pasted) return;
    event.preventDefault(); setOtp(pasted); inputRefs.current[Math.min(pasted.length, 5)]?.focus();
  };
  const keyOtp = (event: KeyboardEvent<HTMLInputElement>, index: number) => {
    if (event.key === 'Backspace' && !otp[index] && index > 0) inputRefs.current[index - 1]?.focus();
    if (event.key === 'ArrowLeft' && index > 0) inputRefs.current[index - 1]?.focus();
    if (event.key === 'ArrowRight' && index < 5) inputRefs.current[index + 1]?.focus();
  };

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
    <nav className="customer-auth__tabs" aria-label="Account pages"><NavLink to="/login">Login</NavLink><NavLink to="/register">Register</NavLink></nav>
    <form className="customer-auth__form" onSubmit={step === 'phone' ? event => { event.preventDefault(); void requestOtp(); } : verify}>
      <label className="customer-auth__field">Mobile number<span className="customer-auth__phone-row"><select className="customer-auth__country" aria-label="Country calling code" value={countryCode} onChange={event => setCountryCode(event.target.value)} disabled={step === 'otp' || submitting}><option value="+91">India +91</option><option value="+1">US/Canada +1</option><option value="+44">UK +44</option><option value="+61">Australia +61</option><option value="+971">UAE +971</option></select><input className="customer-auth__input" type="tel" inputMode="numeric" placeholder="Mobile number" autoComplete="tel-national" maxLength={14} required value={phone} onChange={event => setPhone(event.target.value.replace(/[^\d\s()-]/g, ''))} disabled={step === 'otp' || submitting} /></span></label>
      {step === 'otp' && <div className="customer-auth__otp-block"><p className="customer-auth__otp-copy">Enter the six-digit code sent to {countryCode} {phone}.</p><div className="customer-auth__otp-inputs" role="group" aria-label="Six-digit verification code">{Array.from({ length: 6 }, (_, index) => <input key={index} ref={element => { inputRefs.current[index] = element; }} className="customer-auth__otp-input" type="text" inputMode="numeric" autoComplete={index === 0 ? 'one-time-code' : 'off'} aria-label={`Digit ${index + 1}`} maxLength={1} value={otp[index] || ''} onChange={event => setDigit(index, event.target.value)} onPaste={pasteOtp} onKeyDown={event => keyOtp(event, index)} disabled={submitting} />)}</div><div className="customer-auth__otp-resend"><span>{seconds > 0 ? `Resend code in ${seconds}s` : 'Didn’t receive a code?'}</span><button type="button" onClick={() => void requestOtp(true)} disabled={seconds > 0 || submitting}>Resend OTP</button></div>{developmentOtp && <p className="customer-auth__test-banner">Development mode code: <strong>{developmentOtp}</strong></p>}</div>}
      <button className="customer-auth__submit" type="submit" disabled={submitting}>{submitting ? (step === 'otp' ? 'Verifying…' : 'Sending code…') : step === 'otp' ? 'Verify & log in' : 'Send OTP'} <span aria-hidden="true">→</span></button>
      {step === 'otp' && <button className="customer-auth__text-button" type="button" onClick={() => { setStep('phone'); setFeedback(''); setOtp(''); }} disabled={submitting}>Change mobile number</button>}
    </form>
    {feedback && <p className="customer-auth__feedback" role="status">{feedback}</p>}
  </AuthPage>;
};

export default Login;
