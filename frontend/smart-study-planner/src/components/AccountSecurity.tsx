import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Shield, Mail, KeyRound, Trash2, AlertTriangle } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ApiError } from '../api/client';
import Modal from './Modal';

type Errors = Record<string, string>;

const emailPattern = /\S+@\S+\.\S+/;

/** Maps an API error to the form field it belongs to. */
function fieldErrors(err: unknown, passwordField: string, emailField?: string): Errors {
  if (err instanceof ApiError) {
    if (err.status === 403) return { [passwordField]: err.message };
    if (err.status === 409 && emailField) return { [emailField]: err.message };
    return { general: err.message };
  }
  return { general: 'Something went wrong. Please try again.' };
}

export default function AccountSecurity() {
  const { user, updateAccount, deleteAccount, showToast } = useApp();
  const navigate = useNavigate();

  /* ---------- Change email ---------- */
  const [emailForm, setEmailForm] = useState({ email: '', password: '' });
  const [emailErrors, setEmailErrors] = useState<Errors>({});
  const [emailSaving, setEmailSaving] = useState(false);

  const handleEmailSave = async () => {
    const errs: Errors = {};
    const email = emailForm.email.trim();
    if (!email) errs.email = 'New email is required';
    else if (!emailPattern.test(email)) errs.email = 'Enter a valid email';
    else if (email.toLowerCase() === user?.email.toLowerCase()) errs.email = 'This is already your email';
    if (!emailForm.password) errs.password = 'Enter your current password';
    setEmailErrors(errs);
    if (Object.keys(errs).length > 0) return;

    setEmailSaving(true);
    try {
      await updateAccount({ email, current_password: emailForm.password });
      setEmailForm({ email: '', password: '' });
      showToast('Email updated successfully');
    } catch (err) {
      setEmailErrors(fieldErrors(err, 'password', 'email'));
    } finally {
      setEmailSaving(false);
    }
  };

  /* ---------- Change password ---------- */
  const [pwForm, setPwForm] = useState({ current: '', next: '', confirm: '' });
  const [pwErrors, setPwErrors] = useState<Errors>({});
  const [pwSaving, setPwSaving] = useState(false);

  const handlePasswordSave = async () => {
    const errs: Errors = {};
    if (!pwForm.current) errs.current = 'Enter your current password';
    if (!pwForm.next) errs.next = 'New password is required';
    else if (pwForm.next.length < 6) errs.next = 'Password must be at least 6 characters';
    else if (pwForm.next === pwForm.current) errs.next = 'New password must be different';
    if (pwForm.confirm !== pwForm.next) errs.confirm = 'Passwords do not match';
    setPwErrors(errs);
    if (Object.keys(errs).length > 0) return;

    setPwSaving(true);
    try {
      await updateAccount({ new_password: pwForm.next, current_password: pwForm.current });
      setPwForm({ current: '', next: '', confirm: '' });
      showToast('Password changed successfully');
    } catch (err) {
      setPwErrors(fieldErrors(err, 'current'));
    } finally {
      setPwSaving(false);
    }
  };

  /* ---------- Delete account ---------- */
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');
  const [deleteErrors, setDeleteErrors] = useState<Errors>({});
  const [deleting, setDeleting] = useState(false);

  const closeDelete = () => {
    setDeleteOpen(false);
    setDeletePassword('');
    setDeleteErrors({});
  };

  const handleDelete = async () => {
    if (!deletePassword) {
      setDeleteErrors({ password: 'Enter your password to confirm' });
      return;
    }
    setDeleting(true);
    try {
      await deleteAccount(deletePassword);
      showToast('Your account has been deleted', 'info');
      navigate('/', { replace: true });
    } catch (err) {
      setDeleteErrors(fieldErrors(err, 'password'));
      setDeleting(false);
    }
  };

  const sectionTitle = { fontSize: '0.95rem', fontWeight: 600, display: 'flex', alignItems: 'center', gap: 8 } as const;
  const column = { display: 'flex', flexDirection: 'column', gap: 'var(--space-md)' } as const;

  return (
    <div className="card" style={{ marginTop: 'var(--space-xl)' }}>
      <div className="card-header">
        <h2 className="card-title"><Shield size={18} style={{ marginRight: 8, verticalAlign: 'middle' }} />Account & Security</h2>
      </div>

      <div className="grid-2">
        {/* Change Email */}
        <div style={column}>
          <div style={sectionTitle}><Mail size={16} /> Change Email</div>
          <div className="form-group">
            <label htmlFor="acc-email">New Email</label>
            <input id="acc-email" type="email" className={`form-input ${emailErrors.email ? 'error' : ''}`}
              placeholder={user?.email} value={emailForm.email}
              onChange={e => setEmailForm(p => ({ ...p, email: e.target.value }))} />
            {emailErrors.email && <span className="form-error">{emailErrors.email}</span>}
          </div>
          <div className="form-group">
            <label htmlFor="acc-email-pw">Current Password</label>
            <input id="acc-email-pw" type="password" className={`form-input ${emailErrors.password ? 'error' : ''}`}
              autoComplete="current-password" value={emailForm.password}
              onChange={e => setEmailForm(p => ({ ...p, password: e.target.value }))} />
            {emailErrors.password && <span className="form-error">{emailErrors.password}</span>}
          </div>
          {emailErrors.general && <span className="form-error" role="alert">{emailErrors.general}</span>}
          <div>
            <button className="btn btn-primary btn-sm" onClick={handleEmailSave} disabled={emailSaving}>
              {emailSaving ? 'Updating...' : 'Update Email'}
            </button>
          </div>
        </div>

        {/* Change Password */}
        <div style={column}>
          <div style={sectionTitle}><KeyRound size={16} /> Change Password</div>
          <div className="form-group">
            <label htmlFor="acc-pw-current">Current Password</label>
            <input id="acc-pw-current" type="password" className={`form-input ${pwErrors.current ? 'error' : ''}`}
              autoComplete="current-password" value={pwForm.current}
              onChange={e => setPwForm(p => ({ ...p, current: e.target.value }))} />
            {pwErrors.current && <span className="form-error">{pwErrors.current}</span>}
          </div>
          <div className="form-group">
            <label htmlFor="acc-pw-new">New Password</label>
            <input id="acc-pw-new" type="password" className={`form-input ${pwErrors.next ? 'error' : ''}`}
              autoComplete="new-password" value={pwForm.next}
              onChange={e => setPwForm(p => ({ ...p, next: e.target.value }))} />
            {pwErrors.next && <span className="form-error">{pwErrors.next}</span>}
          </div>
          <div className="form-group">
            <label htmlFor="acc-pw-confirm">Confirm New Password</label>
            <input id="acc-pw-confirm" type="password" className={`form-input ${pwErrors.confirm ? 'error' : ''}`}
              autoComplete="new-password" value={pwForm.confirm}
              onChange={e => setPwForm(p => ({ ...p, confirm: e.target.value }))} />
            {pwErrors.confirm && <span className="form-error">{pwErrors.confirm}</span>}
          </div>
          {pwErrors.general && <span className="form-error" role="alert">{pwErrors.general}</span>}
          <div>
            <button className="btn btn-primary btn-sm" onClick={handlePasswordSave} disabled={pwSaving}>
              {pwSaving ? 'Updating...' : 'Update Password'}
            </button>
          </div>
        </div>
      </div>

      {/* Danger Zone */}
      <div style={{
        marginTop: 'var(--space-xl)', padding: 'var(--space-lg)', borderRadius: 'var(--radius-md)',
        border: '1px solid var(--color-danger)', background: 'var(--color-danger-muted)',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 'var(--space-lg)', flexWrap: 'wrap',
      }}>
        <div>
          <div style={{ ...sectionTitle, color: 'var(--color-danger)' }}><AlertTriangle size={16} /> Delete Account</div>
          <div style={{ fontSize: '0.82rem', color: 'var(--color-text-muted)', marginTop: 4 }}>
            Permanently delete your account and all your subjects, topics, tasks and timetable. This cannot be undone.
          </div>
        </div>
        <button className="btn btn-danger btn-sm" onClick={() => setDeleteOpen(true)}>
          <Trash2 size={14} /> Delete Account
        </button>
      </div>

      <Modal
        isOpen={deleteOpen}
        onClose={closeDelete}
        title="Delete Account"
        footer={
          <>
            <button className="btn btn-secondary" onClick={closeDelete} disabled={deleting}>Cancel</button>
            <button className="btn btn-danger" onClick={handleDelete} disabled={deleting}>
              {deleting ? 'Deleting...' : 'Delete My Account'}
            </button>
          </>
        }
      >
        <div className="delete-confirm">
          <div className="delete-confirm-icon"><AlertTriangle size={24} /></div>
          <h3>Delete your account?</h3>
          <p>All your study data will be permanently removed. Enter your password to confirm.</p>
        </div>
        <div className="form-group" style={{ marginTop: 'var(--space-lg)' }}>
          <label htmlFor="acc-delete-pw">Password</label>
          <input id="acc-delete-pw" type="password" className={`form-input ${deleteErrors.password ? 'error' : ''}`}
            autoComplete="current-password" value={deletePassword}
            onChange={e => setDeletePassword(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter') handleDelete(); }} />
          {deleteErrors.password && <span className="form-error">{deleteErrors.password}</span>}
          {deleteErrors.general && <span className="form-error" role="alert">{deleteErrors.general}</span>}
        </div>
      </Modal>
    </div>
  );
}
