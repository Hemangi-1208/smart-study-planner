import { useState } from 'react';
import {
  User, Clock, Zap, Calendar, Plus, Edit2, Trash2,
  BookOpen, Dumbbell, Coffee, Moon, Briefcase, MoreHorizontal, Save
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { Commitment, StudentProfile } from '../data/types';
import Modal from '../components/Modal';
import DeleteConfirm from '../components/DeleteConfirm';
import AccountSecurity from '../components/AccountSecurity';

export default function ProfilePage() {
  const { profile, updateProfile, commitments, addCommitment, updateCommitment, deleteCommitment } = useApp();
  const [profileForm, setProfileForm] = useState<StudentProfile>({ ...profile });
  const [commitModalOpen, setCommitModalOpen] = useState(false);
  const [editCommitment, setEditCommitment] = useState<Commitment | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [commitForm, setCommitForm] = useState({
    type: 'Class' as Commitment['type'],
    title: '',
    day: 'Monday',
    startTime: '',
    endTime: '',
  });
  const [commitErrors, setCommitErrors] = useState<Record<string, string>>({});

  const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

  const handleProfileSave = () => {
    updateProfile(profileForm);
  };

  const getCommitmentIcon = (type: string) => {
    switch (type) {
      case 'Class': return <BookOpen size={16} />;
      case 'Exercise': return <Dumbbell size={16} />;
      case 'Meal': return <Coffee size={16} />;
      case 'Sleep': return <Moon size={16} />;
      case 'Work': return <Briefcase size={16} />;
      default: return <MoreHorizontal size={16} />;
    }
  };

  const getCommitmentColor = (type: string) => {
    switch (type) {
      case 'Class': return { bg: 'var(--color-primary-muted)', color: 'var(--color-primary)' };
      case 'Exercise': return { bg: 'var(--color-success-muted)', color: 'var(--color-success)' };
      case 'Meal': return { bg: 'var(--color-warning-muted)', color: 'var(--color-warning)' };
      case 'Sleep': return { bg: 'var(--color-info-muted)', color: 'var(--color-info)' };
      case 'Work': return { bg: '#ec489920', color: '#ec4899' };
      default: return { bg: 'var(--color-surface-hover)', color: 'var(--color-text-secondary)' };
    }
  };

  const openAddCommitment = () => {
    setEditCommitment(null);
    setCommitForm({ type: 'Class', title: '', day: 'Monday', startTime: '', endTime: '' });
    setCommitErrors({});
    setCommitModalOpen(true);
  };

  const openEditCommitment = (c: Commitment) => {
    setEditCommitment(c);
    setCommitForm({ type: c.type, title: c.title, day: c.day, startTime: c.startTime, endTime: c.endTime });
    setCommitErrors({});
    setCommitModalOpen(true);
  };

  const validateCommitment = () => {
    const errs: Record<string, string> = {};
    if (!commitForm.title.trim()) errs.title = 'Title is required';
    if (!commitForm.startTime) errs.startTime = 'Start time is required';
    if (!commitForm.endTime) errs.endTime = 'End time is required';
    setCommitErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleCommitmentSave = () => {
    if (!validateCommitment()) return;
    if (editCommitment) {
      updateCommitment({ ...commitForm, id: editCommitment.id });
    } else {
      addCommitment(commitForm);
    }
    setCommitModalOpen(false);
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Profile & Settings</h1>
          <p className="page-subtitle">Manage your profile and study preferences</p>
        </div>
        <button className="btn btn-primary" onClick={handleProfileSave}>
          <Save size={16} /> Save Changes
        </button>
      </div>

      <div className="grid-2">
        {/* Personal Information */}
        <div className="card">
          <div className="card-header">
            <h2 className="card-title"><User size={18} style={{ marginRight: 8, verticalAlign: 'middle' }} />Personal Information</h2>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-lg)' }}>
            <div className="form-group">
              <label>Full Name</label>
              <input className="form-input" value={profileForm.name}
                onChange={e => setProfileForm(p => ({ ...p, name: e.target.value }))} />
            </div>
            <div className="form-group">
              <label>Email</label>
              <input className="form-input" value={profile.email} readOnly disabled />
              <span style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>
                Change it under Account & Security below
              </span>
            </div>
            <div className="form-group">
              <label>Education Level</label>
              <input className="form-input" value={profileForm.educationLevel}
                onChange={e => setProfileForm(p => ({ ...p, educationLevel: e.target.value }))} />
            </div>
            <div className="form-group">
              <label>Time Zone</label>
              <input className="form-input" value={profileForm.timezone}
                onChange={e => setProfileForm(p => ({ ...p, timezone: e.target.value }))} />
            </div>
          </div>
        </div>

        {/* Study Preferences */}
        <div className="card">
          <div className="card-header">
            <h2 className="card-title"><Zap size={18} style={{ marginRight: 8, verticalAlign: 'middle' }} />Study Preferences</h2>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-lg)' }}>
            <div className="form-group">
              <label>Preferred Study Hours (per day)</label>
              <input type="number" className="form-input" value={profileForm.preferredStudyHours}
                onChange={e => setProfileForm(p => ({ ...p, preferredStudyHours: Number(e.target.value) }))} />
            </div>
            <div className="form-group">
              <label>High-Energy Period</label>
              <select className="form-input" value={profileForm.highEnergyPeriod}
                onChange={e => setProfileForm(p => ({ ...p, highEnergyPeriod: e.target.value }))}>
                <option>Morning (8 AM - 12 PM)</option>
                <option>Afternoon (12 PM - 4 PM)</option>
                <option>Evening (4 PM - 8 PM)</option>
                <option>Night (8 PM - 12 AM)</option>
              </select>
            </div>
            <div className="form-group">
              <label>Focus Session Duration (minutes)</label>
              <input type="number" className="form-input" value={profileForm.focusDuration}
                onChange={e => setProfileForm(p => ({ ...p, focusDuration: Number(e.target.value) }))} />
            </div>
            <div className="form-group">
              <label>Break Duration (minutes)</label>
              <input type="number" className="form-input" value={profileForm.breakDuration}
                onChange={e => setProfileForm(p => ({ ...p, breakDuration: Number(e.target.value) }))} />
            </div>
          </div>
        </div>
      </div>

      {/* Weekly Availability */}
      <div className="card" style={{ marginTop: 'var(--space-xl)' }}>
        <div className="card-header">
          <h2 className="card-title"><Calendar size={18} style={{ marginRight: 8, verticalAlign: 'middle' }} />Weekly Availability</h2>
        </div>
        <div className="availability-grid">
          {days.map(day => {
            const avail = profileForm.availability[day];
            return (
              <div className="availability-row" key={day}>
                <div className="availability-day">{day}</div>
                <label className="toggle-switch">
                  <input type="checkbox" checked={avail.available}
                    onChange={e => setProfileForm(p => ({
                      ...p,
                      availability: { ...p.availability, [day]: { ...avail, available: e.target.checked } },
                    }))} />
                  <span className="toggle-slider" />
                </label>
                <input type="time" className="time-input" value={avail.startTime}
                  disabled={!avail.available}
                  onChange={e => setProfileForm(p => ({
                    ...p,
                    availability: { ...p.availability, [day]: { ...avail, startTime: e.target.value } },
                  }))} />
                <input type="time" className="time-input" value={avail.endTime}
                  disabled={!avail.available}
                  onChange={e => setProfileForm(p => ({
                    ...p,
                    availability: { ...p.availability, [day]: { ...avail, endTime: e.target.value } },
                  }))} />
              </div>
            );
          })}
        </div>
      </div>

      {/* Fixed Commitments */}
      <div className="card" style={{ marginTop: 'var(--space-xl)' }}>
        <div className="card-header">
          <h2 className="card-title"><Clock size={18} style={{ marginRight: 8, verticalAlign: 'middle' }} />Fixed Commitments</h2>
          <button className="btn btn-primary btn-sm" onClick={openAddCommitment}>
            <Plus size={14} /> Add Commitment
          </button>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-sm)' }}>
          {commitments.map(c => {
            const cStyle = getCommitmentColor(c.type);
            return (
              <div className="commitment-card" key={c.id}>
                <div className="commitment-info">
                  <div className="commitment-type-icon" style={{ background: cStyle.bg, color: cStyle.color }}>
                    {getCommitmentIcon(c.type)}
                  </div>
                  <div className="commitment-details">
                    <h4>{c.title}</h4>
                    <p>{c.day} • {c.startTime} - {c.endTime}</p>
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 'var(--space-xs)' }}>
                  <span className="badge badge-neutral">{c.type}</span>
                  <button className="btn btn-ghost btn-icon sm" onClick={() => openEditCommitment(c)}>
                    <Edit2 size={14} />
                  </button>
                  <button className="btn btn-ghost btn-icon sm" onClick={() => setDeleteId(c.id)}>
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <AccountSecurity />

      {/* Add/Edit Commitment Modal */}
      <Modal isOpen={commitModalOpen} onClose={() => setCommitModalOpen(false)}
        title={editCommitment ? 'Edit Commitment' : 'Add Commitment'}
        footer={
          <>
            <button className="btn btn-secondary" onClick={() => setCommitModalOpen(false)}>Cancel</button>
            <button className="btn btn-primary" onClick={handleCommitmentSave}>
              {editCommitment ? 'Update' : 'Add'}
            </button>
          </>
        }
      >
        <div className="form-group">
          <label>Type</label>
          <select className="form-input" value={commitForm.type}
            onChange={e => setCommitForm(p => ({ ...p, type: e.target.value as Commitment['type'] }))}>
            <option value="Class">Class</option>
            <option value="Work">Work</option>
            <option value="Meal">Meal</option>
            <option value="Sleep">Sleep</option>
            <option value="Exercise">Exercise</option>
            <option value="Other">Other</option>
          </select>
        </div>
        <div className="form-group">
          <label>Title</label>
          <input className={`form-input ${commitErrors.title ? 'error' : ''}`} placeholder="e.g., DBMS Lecture"
            value={commitForm.title} onChange={e => setCommitForm(p => ({ ...p, title: e.target.value }))} />
          {commitErrors.title && <span className="form-error">{commitErrors.title}</span>}
        </div>
        <div className="form-group">
          <label>Day</label>
          <select className="form-input" value={commitForm.day}
            onChange={e => setCommitForm(p => ({ ...p, day: e.target.value }))}>
            {days.map(d => <option key={d} value={d}>{d}</option>)}
          </select>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-md)' }}>
          <div className="form-group">
            <label>Start Time</label>
            <input type="time" className={`form-input ${commitErrors.startTime ? 'error' : ''}`}
              value={commitForm.startTime} onChange={e => setCommitForm(p => ({ ...p, startTime: e.target.value }))} />
            {commitErrors.startTime && <span className="form-error">{commitErrors.startTime}</span>}
          </div>
          <div className="form-group">
            <label>End Time</label>
            <input type="time" className={`form-input ${commitErrors.endTime ? 'error' : ''}`}
              value={commitForm.endTime} onChange={e => setCommitForm(p => ({ ...p, endTime: e.target.value }))} />
            {commitErrors.endTime && <span className="form-error">{commitErrors.endTime}</span>}
          </div>
        </div>
      </Modal>

      <DeleteConfirm isOpen={!!deleteId} onClose={() => setDeleteId(null)}
        onConfirm={() => { if (deleteId) deleteCommitment(deleteId); setDeleteId(null); }}
        title="Delete Commitment?" message="This commitment will be permanently removed." />
    </div>
  );
}
