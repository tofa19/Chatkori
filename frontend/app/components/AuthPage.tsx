'use client';
import Link from 'next/link';
import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import ThemeToggle from './ThemeToggle';

export default function AuthPage({ mode }: { mode: 'login' | 'register' }) {
  const registerMode = mode === 'register';
  const { login, register } = useAuth();
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (registerMode && username.trim().length < 3) { setError('Username must contain at least 3 characters.'); return; }
    if (registerMode && new TextEncoder().encode(password).length > 72) { setError('Password must be 72 UTF-8 bytes or fewer.'); return; }
    if (registerMode && password !== confirm) { setError('Passwords do not match.'); return; }
    setError(''); setSubmitting(true);
    try { if (registerMode) await register({ username, email, password }); else await login({ email, password }); }
    catch (err) { setError(err instanceof Error ? err.message : 'Something went wrong. Please try again.'); }
    finally { setSubmitting(false); }
  }
  return <main className="auth-shell"><div className="auth-head"><Link href="/" className="brand"><span className="brand-mark">✳</span> chatkori<span className="brand-dot">.</span></Link><ThemeToggle /></div><div className="auth-grid"><section className="auth-story"><div className="story-content"><div className="eyebrow"><span className="eyebrow-dot"/> A SPACE FOR YOUR PEOPLE</div><h1>Life is better<br/><em>in conversation.</em></h1><p>From the big news to the little things, stay close to the people who make your world feel like yours.</p><div className="story-note"><span>✳</span><div><strong>Make yourself at home.</strong><small>There’s always room for one more conversation.</small></div></div></div><div className="story-decoration">✳</div></section><section className="auth-form-side"><div className="auth-form"><Link className="back-link" href="/">← &nbsp; Back to home</Link><div className="auth-kicker">{registerMode ? 'LET’S GET STARTED' : 'GOOD TO SEE YOU AGAIN'}</div><h2>{registerMode ? 'Join the conversation.' : 'Welcome back.'}</h2><p>{registerMode ? 'Create your account and say hello.' : 'Your people are just a message away.'}</p>{error && <div className="form-error" role="alert">{error}</div>}<form onSubmit={submit}>
    {registerMode && <label>Username <small className="username-hint">Usernames are unique and not case-sensitive.</small><input value={username} onChange={e => setUsername(e.target.value)} required minLength={3} maxLength={30} autoComplete="username" placeholder="What should we call you?" /></label>}
    <label>Email address<input type="email" value={email} onChange={e => setEmail(e.target.value)} required autoComplete="email" placeholder="you@example.com" /></label>
    <label htmlFor="password">Password</label>
    <div className="password-field"><input id="password" type={showPassword ? 'text' : 'password'} value={password} onChange={e => setPassword(e.target.value)} required minLength={registerMode ? 8 : undefined} maxLength={100} autoComplete={registerMode ? 'new-password' : 'current-password'} placeholder={registerMode ? 'At least 8 characters' : 'Enter your password'} /><button type="button" className="password-toggle" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? 'Hide password' : 'Show password'} aria-pressed={showPassword} title={showPassword ? 'Hide password' : 'Show password'}><EyeIcon visible={showPassword} /></button></div>
    {registerMode && <><label htmlFor="confirm-password">Confirm password</label><div className="password-field"><input id="confirm-password" type={showConfirm ? 'text' : 'password'} value={confirm} onChange={e => setConfirm(e.target.value)} required autoComplete="new-password" placeholder="Enter it one more time" /><button type="button" className="password-toggle" onClick={() => setShowConfirm(!showConfirm)} aria-label={showConfirm ? 'Hide confirm password' : 'Show confirm password'} aria-pressed={showConfirm} title={showConfirm ? 'Hide confirm password' : 'Show confirm password'}><EyeIcon visible={showConfirm} /></button></div></>}
    <button className="button button-dark auth-submit" disabled={submitting}>{submitting ? 'Just a moment…' : registerMode ? 'Create account' : 'Log in'} <span>↗</span></button></form><div className="auth-switch">{registerMode ? 'Already part of ChatKori?' : 'New around here?'} <Link href={registerMode ? '/login' : '/register'}>{registerMode ? 'Log in' : 'Create an account'} →</Link></div></div></section></div></main>;
}

function EyeIcon({ visible }: { visible: boolean }) {
  return <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>{visible && <path d="M4 4l16 16"/>}</svg>;
}
