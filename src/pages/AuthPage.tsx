import { Eye, EyeOff } from 'lucide-react';
import { FormEvent, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAppConfig } from '../context/AppConfigContext';
import { useAuth } from '../context/AuthContext';
import { trackEvent } from '../services/analytics';

export default function AuthPage({ mode }: { mode: 'login' | 'register' }) {
  const { config } = useAppConfig();
  const { user, signIn, signUp } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const referrer = new URLSearchParams(location.search).get('ref');

  if (user) return <Navigate to="/dashboard" replace />;

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError('');
    if (mode === 'register' && name.trim().length < 2) return setError('Enter your full name.');
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setError('Enter a valid email address.');
    if (password.length < 6) return setError('Password must contain at least 6 characters.');
    setBusy(true);
    const result = mode === 'login' ? await signIn(email, password) : await signUp(name, email, password, referrer);
    setBusy(false);
    if (result.error) return setError(result.error);
    void trackEvent(mode === 'login' ? 'login_succeeded_v4' : 'registration_succeeded_v4', { referred: Boolean(referrer) });
    navigate('/dashboard', { replace: true });
  }

  return <div className="auth-wrap">
    <div className="auth-card surface">
      <div className="auth-brand"><span className="brand-dot" />{config.brandName}</div>
      <span className="section-kicker">{mode === 'login' ? 'Welcome back' : 'Create your account'}</span>
      <h1>{mode === 'login' ? 'Sign in to continue' : 'Start your Earn Chat journey'}</h1>
      <p>{mode === 'login' ? 'Your account keeps your progress, referrals and withdrawal status together.' : `Create your account and follow the guided setup. The current first-withdrawal journey requires ${config.requiredDays} days and ${config.requiredReferrals} confirmed referrals.`}</p>
      <form onSubmit={submit} noValidate>
        {mode === 'register' && <label className="field"><span>Full name</span><input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" placeholder="Your full name" /></label>}
        <label className="field"><span>Email address</span><input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" placeholder="you@example.com" /></label>
        <label className="field"><span>Password</span><div className="password-field"><input type={showPassword ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} placeholder="At least 6 characters" /><button type="button" onClick={() => setShowPassword((v) => !v)} aria-label={showPassword ? 'Hide password' : 'Show password'}>{showPassword ? <EyeOff size={17} /> : <Eye size={17} />}</button></div></label>
        {error && <div className="form-error" role="alert">{error}</div>}
        <button className="button primary full" disabled={busy}>{busy ? 'Please wait…' : mode === 'login' ? 'Sign in' : 'Create account'}</button>
      </form>
      <div className="auth-switch">{mode === 'login' ? <>New to Earn Chat? <Link to="/register">Create an account</Link></> : <>Already have an account? <Link to="/login">Sign in</Link></>}</div>
    </div>
  </div>;
}
