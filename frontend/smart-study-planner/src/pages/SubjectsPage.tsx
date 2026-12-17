import { useState, useMemo } from 'react';
import { Plus, Search, Edit2, Trash2, Calendar, Target, Award, BookOpen } from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { Subject } from '../data/types';
import { daysRemaining, formatDate } from '../data/types';
import Modal from '../components/Modal';
import DeleteConfirm from '../components/DeleteConfirm';

export default function SubjectsPage() {
  const { subjects, addSubject, updateSubject, deleteSubject } = useApp();
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editSubject, setEditSubject] = useState<Subject | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [form, setForm] = useState({ name: '', examDate: '', weightage: '', targetScore: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});

  const filtered = useMemo(() =>
    subjects.filter(s => s.name.toLowerCase().includes(search.toLowerCase())),
    [subjects, search]
  );

  const openAdd = () => {
    setEditSubject(null);
    setForm({ name: '', examDate: '', weightage: '', targetScore: '' });
    setErrors({});
    setModalOpen(true);
  };

  const openEdit = (s: Subject) => {
    setEditSubject(s);
    setForm({ name: s.name, examDate: s.examDate, weightage: String(s.weightage), targetScore: String(s.targetScore) });
    setErrors({});
    setModalOpen(true);
  };

  const validate = () => {
    const errs: Record<string, string> = {};
    if (!form.name.trim()) errs.name = 'Subject name is required';
    if (!form.examDate) errs.examDate = 'Exam date is required';
    if (!form.weightage || isNaN(Number(form.weightage))) errs.weightage = 'Valid weightage required';
    if (!form.targetScore || isNaN(Number(form.targetScore))) errs.targetScore = 'Valid target score required';
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSave = () => {
    if (!validate()) return;
    if (editSubject) {
      updateSubject({ ...editSubject, name: form.name, examDate: form.examDate, weightage: Number(form.weightage), targetScore: Number(form.targetScore) });
    } else {
      addSubject({ name: form.name, examDate: form.examDate, weightage: Number(form.weightage), targetScore: Number(form.targetScore) });
    }
    setModalOpen(false);
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">My Subjects</h1>
          <p className="page-subtitle">Manage your courses and track progress</p>
        </div>
        <button className="btn btn-primary" onClick={openAdd}>
          <Plus size={16} /> Add Subject
        </button>
      </div>

      {/* Search */}
      <div className="filter-bar">
        <div className="search-wrapper">
          <Search size={16} />
          <input
            className="search-input"
            placeholder="Search subjects..."
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>
      </div>

      {/* Subject Cards */}
      <div className="grid-4">
        {filtered.map(subject => {
          const days = daysRemaining(subject.examDate);
          const progressClass = subject.completionPercentage >= 70 ? 'success' :
            subject.completionPercentage >= 40 ? '' : 'warning';
          return (
            <div className="subject-card" key={subject.id} style={{ borderTopColor: subject.color }}
              onClick={() => openEdit(subject)}>
              <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 3, background: subject.color }} />
              <div className="subject-card-header">
                <div className="subject-name">{subject.name}</div>
                <div className="subject-card-actions" onClick={e => e.stopPropagation()}>
                  <button className="btn btn-ghost btn-icon sm" onClick={() => openEdit(subject)}>
                    <Edit2 size={14} />
                  </button>
                  <button className="btn btn-ghost btn-icon sm" onClick={() => setDeleteId(subject.id)}>
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
              <div className="subject-meta">
                <div className="subject-meta-item">
                  <span className="subject-meta-label"><Calendar size={13} style={{ marginRight: 4, verticalAlign: 'middle' }} />Exam Date</span>
                  <span className="subject-meta-value">{formatDate(subject.examDate, { month: 'short', day: 'numeric', year: 'numeric' })}</span>
                </div>
                <div className="subject-meta-item">
                  <span className="subject-meta-label">Days Left</span>
                  <span className="subject-meta-value" style={{ color: days <= 14 ? 'var(--color-danger)' : days <= 30 ? 'var(--color-warning)' : 'var(--color-success)' }}>
                    {days} days
                  </span>
                </div>
                <div className="subject-meta-item">
                  <span className="subject-meta-label"><Award size={13} style={{ marginRight: 4, verticalAlign: 'middle' }} />Weightage</span>
                  <span className="subject-meta-value">{subject.weightage}%</span>
                </div>
                <div className="subject-meta-item">
                  <span className="subject-meta-label"><Target size={13} style={{ marginRight: 4, verticalAlign: 'middle' }} />Target</span>
                  <span className="subject-meta-value">{subject.targetScore}%</span>
                </div>
              </div>
              <div className="subject-progress">
                <div className="subject-progress-label">
                  <span style={{ color: 'var(--color-text-muted)' }}>Completion</span>
                  <span style={{ color: 'var(--color-text-primary)', fontWeight: 600 }}>{subject.completionPercentage}%</span>
                </div>
                <div className="progress-bar">
                  <div className={`progress-fill ${progressClass}`} style={{ width: `${subject.completionPercentage}%` }} />
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {filtered.length === 0 && (
        <div className="empty-state">
          <BookOpen size={48} />
          <h3>No subjects found</h3>
          <p>Add a subject to get started with your study plan</p>
        </div>
      )}

      {/* Add/Edit Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editSubject ? 'Edit Subject' : 'Add Subject'}
        footer={
          <>
            <button className="btn btn-secondary" onClick={() => setModalOpen(false)}>Cancel</button>
            <button className="btn btn-primary" onClick={handleSave}>
              {editSubject ? 'Update' : 'Add Subject'}
            </button>
          </>
        }
      >
        <div className="form-group">
          <label>Subject Name</label>
          <input className={`form-input ${errors.name ? 'error' : ''}`} placeholder="e.g., Database Management Systems"
            value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))} />
          {errors.name && <span className="form-error">{errors.name}</span>}
        </div>
        <div className="form-group">
          <label>Exam Date</label>
          <input type="date" className={`form-input ${errors.examDate ? 'error' : ''}`}
            value={form.examDate} onChange={e => setForm(p => ({ ...p, examDate: e.target.value }))} />
          {errors.examDate && <span className="form-error">{errors.examDate}</span>}
        </div>
        <div className="form-group">
          <label>Exam Weightage (%)</label>
          <input type="number" className={`form-input ${errors.weightage ? 'error' : ''}`} placeholder="e.g., 30"
            value={form.weightage} onChange={e => setForm(p => ({ ...p, weightage: e.target.value }))} />
          {errors.weightage && <span className="form-error">{errors.weightage}</span>}
        </div>
        <div className="form-group">
          <label>Target Score (%)</label>
          <input type="number" className={`form-input ${errors.targetScore ? 'error' : ''}`} placeholder="e.g., 85"
            value={form.targetScore} onChange={e => setForm(p => ({ ...p, targetScore: e.target.value }))} />
          {errors.targetScore && <span className="form-error">{errors.targetScore}</span>}
        </div>
      </Modal>

      {/* Delete Confirmation */}
      <DeleteConfirm
        isOpen={!!deleteId}
        onClose={() => setDeleteId(null)}
        onConfirm={() => { if (deleteId) deleteSubject(deleteId); setDeleteId(null); }}
        title="Delete Subject?"
        message="This will permanently remove this subject and its topics, tasks and study sessions. This action cannot be undone."
      />
    </div>
  );
}
