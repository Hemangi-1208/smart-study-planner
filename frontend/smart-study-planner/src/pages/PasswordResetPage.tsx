import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { GraduationCap } from 'lucide-react';
import { forgotPasswordRequest, resetPasswordRequest } from '../api/auth';
import { ApiError } from '../api/client';

export default function PasswordResetPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const token = params.get('token') || '';
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const handleForgot = async (e: React.FormEvent) => {
    e.preventDefault(); setError(''); setMessage('');
    if (!/\S+@\S+\.\S+/.test(email.trim())) { setError('Enter a valid email address'); return; }
    setBusy(true);
    try { const result = await forgotPasswordRequest(email.trim().toLowerCase()); setMessage(result.message); }
    catch (err) { setError(err instanceof ApiError ? err.message : 'Could not request a reset link. Please try again.'); }
    finally { setBusy(false); }
  };

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault(); setError(''); setMessage('');
    if (password.length < 6) { setError('Password must be at least 6 characters'); return; }
    if (password !== confirmPassword) { setError('Passwords do not match'); return; }
    setBusy(true);
    try { const result = await resetPasswordRequest(token, password); setMessage(result.message); setTimeout(() => navigate('/'), 1800); }
    catch (err) { setError(err instanceof ApiError ? err.message : 'Could not reset password. Please request a new link.'); }
    finally { setBusy(false); }
  };

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="auth-logo">
          <div className="auth-logo-icon"><GraduationCap size={28} /></div>
          <h1>{token ? 'Create New Password' : 'Forgot Password?'}</h1>
          <p>{token ? 'Choose a new password for your account' : 'Enter your registered email to receive a reset link'}</p>
        </div>
        {!token ? (
          <form className="auth-form" onSubmit={handleForgot} noValidate>
            <div className="form-group">
              <label htmlFor="reset-email">Email Address</label>
              <input id="reset-email" type="email" className="form-input" placeholder="you@university.edu" value={email} onChange={e => setEmail(e.target.value)} />
            </div>
            {message && <span className="form-success" role="status">{message}</span>}
            {error && <span className="form-error" role="alert">{error}</span>}
            <button type="submit" className="btn btn-primary full-width" disabled={busy}>{busy ? 'Sending...' : 'Send Reset Link'}</button>
          </form>
        ) : (
          <form className="auth-form" onSubmit={handleReset} noValidate>
            <div className="form-group">
              <label htmlFor="new-password">New Password</label>
              <input id="new-password" type="password" className="form-input" placeholder="At least 6 characters" value={password} onChange={e => setPassword(e.target.value)} />
            </div>
            <div className="form-group">
              <label htmlFor="confirm-password">Confirm New Password</label>
              <input id="confirm-password" type="password" className="form-input" placeholder="Enter password again" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} />
            </div>
            {message && <span className="form-success" role="status">{message}</span>}
            {error && <span className="form-error" role="alert">{error}</span>}
            <button type="submit" className="btn btn-primary full-width" disabled={busy}>{busy ? 'Updating...' : 'Reset Password'}</button>
          </form>
        )}
        <div className="auth-footer"><Link to="/" className="form-link">Back to Sign In</Link></div>
      </div>
    </div>
  );
}
