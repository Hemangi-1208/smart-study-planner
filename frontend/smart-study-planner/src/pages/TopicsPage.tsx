import { useState, useMemo } from 'react';
import { Plus, Search, Edit2, Trash2, Layers } from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { Topic } from '../data/types';
import Modal from '../components/Modal';
import DeleteConfirm from '../components/DeleteConfirm';

export default function TopicsPage() {
  const { topics, subjects, addTopic, updateTopic, deleteTopic } = useApp();
  const [search, setSearch] = useState('');
  const [subjectFilter, setSubjectFilter] = useState('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editTopic, setEditTopic] = useState<Topic | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [form, setForm] = useState({ name: '', subjectId: '', difficulty: 'Medium' as Topic['difficulty'], estimatedHours: '', completionPercentage: '0' });
  const [errors, setErrors] = useState<Record<string, string>>({});

  const filtered = useMemo(() =>
    topics.filter(t => {
      const matchSearch = t.name.toLowerCase().includes(search.toLowerCase());
      const matchSubject = subjectFilter === 'all' || t.subjectId === subjectFilter;
      return matchSearch && matchSubject;
    }),
    [topics, search, subjectFilter]
  );

  const getSubjectName = (id: string) => subjects.find(s => s.id === id)?.name || '';
  const getSubjectColor = (id: string) => subjects.find(s => s.id === id)?.color || '#6366f1';

  const openAdd = () => {
    setEditTopic(null);
    setForm({ name: '', subjectId: subjects[0]?.id || '', difficulty: 'Medium', estimatedHours: '', completionPercentage: '0' });
    setErrors({});
    setModalOpen(true);
  };

  const openEdit = (t: Topic) => {
    setEditTopic(t);
    setForm({ name: t.name, subjectId: t.subjectId, difficulty: t.difficulty, estimatedHours: String(t.estimatedHours), completionPercentage: String(t.completionPercentage) });
    setErrors({});
    setModalOpen(true);
  };

  const validate = () => {
    const errs: Record<string, string> = {};
    if (!form.name.trim()) errs.name = 'Topic name is required';
    if (!form.subjectId) errs.subjectId = 'Subject is required';
    if (!form.estimatedHours || isNaN(Number(form.estimatedHours))) errs.estimatedHours = 'Valid hours required';
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSave = () => {
    if (!validate()) return;
    const data = {
      name: form.name,
      subjectId: form.subjectId,
      difficulty: form.difficulty,
      estimatedHours: Number(form.estimatedHours),
      completionPercentage: Number(form.completionPercentage),
    };
    if (editTopic) {
      updateTopic({ ...data, id: editTopic.id });
    } else {
      addTopic(data);
    }
    setModalOpen(false);
  };

  const difficultyClass = (d: string) => d === 'Easy' ? 'badge-success' : d === 'Medium' ? 'badge-warning' : 'badge-danger';

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Topics & Chapters</h1>
          <p className="page-subtitle">Manage your study topics across subjects</p>
        </div>
        <button className="btn btn-primary" onClick={openAdd}>
          <Plus size={16} /> Add Topic
        </button>
      </div>

      <div className="filter-bar">
        <div className="search-wrapper">
          <Search size={16} />
          <input className="search-input" placeholder="Search topics..." value={search} onChange={e => setSearch(e.target.value)} />
        </div>
        <select className="filter-select" value={subjectFilter} onChange={e => setSubjectFilter(e.target.value)}>
          <option value="all">All Subjects</option>
          {subjects.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
      </div>

      <div className="grid-4">
        {filtered.map(topic => {
          const progressClass = topic.completionPercentage >= 80 ? 'success' : topic.completionPercentage >= 40 ? '' : 'warning';
          return (
            <div className="card" key={topic.id} style={{ cursor: 'pointer' }} onClick={() => openEdit(topic)}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 'var(--space-md)' }}>
                <div>
                  <div style={{ fontSize: '0.95rem', fontWeight: 600, marginBottom: 4 }}>{topic.name}</div>
                  <div style={{ fontSize: '0.78rem', color: getSubjectColor(topic.subjectId) }}>
                    {getSubjectName(topic.subjectId)}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 4 }} onClick={e => e.stopPropagation()}>
                  <button className="btn btn-ghost btn-icon sm" onClick={() => openEdit(topic)}><Edit2 size={14} /></button>
                  <button className="btn btn-ghost btn-icon sm" onClick={() => setDeleteId(topic.id)}><Trash2 size={14} /></button>
                </div>
              </div>
              <div style={{ display: 'flex', gap: 'var(--space-sm)', marginBottom: 'var(--space-md)', flexWrap: 'wrap' }}>
                <span className={`badge ${difficultyClass(topic.difficulty)}`}>{topic.difficulty}</span>
                <span className="badge badge-neutral">{topic.estimatedHours}h estimated</span>
              </div>
              <div className="subject-progress">
                <div className="subject-progress-label">
                  <span style={{ color: 'var(--color-text-muted)' }}>Progress</span>
                  <span style={{ fontWeight: 600 }}>{topic.completionPercentage}%</span>
                </div>
                <div className="progress-bar">
                  <div className={`progress-fill ${progressClass}`} style={{ width: `${topic.completionPercentage}%` }} />
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {filtered.length === 0 && (
        <div className="empty-state">
          <Layers size={48} />
          <h3>No topics found</h3>
          <p>Add topics to start tracking your study progress</p>
        </div>
      )}

      {/* Add/Edit Modal */}
      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title={editTopic ? 'Edit Topic' : 'Add Topic'}
        footer={
          <>
            <button className="btn btn-secondary" onClick={() => setModalOpen(false)}>Cancel</button>
            <button className="btn btn-primary" onClick={handleSave}>{editTopic ? 'Update' : 'Add Topic'}</button>
          </>
        }
      >
        <div className="form-group">
          <label>Topic Name</label>
          <input className={`form-input ${errors.name ? 'error' : ''}`} placeholder="e.g., Normalization"
            value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))} />
          {errors.name && <span className="form-error">{errors.name}</span>}
        </div>
        <div className="form-group">
          <label>Subject</label>
          <select className={`form-input ${errors.subjectId ? 'error' : ''}`}
            value={form.subjectId} onChange={e => setForm(p => ({ ...p, subjectId: e.target.value }))}>
            <option value="">Select Subject</option>
            {subjects.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
          {errors.subjectId && <span className="form-error">{errors.subjectId}</span>}
        </div>
        <div className="form-group">
          <label>Difficulty</label>
          <select className="form-input" value={form.difficulty}
            onChange={e => setForm(p => ({ ...p, difficulty: e.target.value as Topic['difficulty'] }))}>
            <option value="Easy">Easy</option>
            <option value="Medium">Medium</option>
            <option value="Hard">Hard</option>
          </select>
        </div>
        <div className="form-group">
          <label>Estimated Study Hours</label>
          <input type="number" className={`form-input ${errors.estimatedHours ? 'error' : ''}`} placeholder="e.g., 5"
            value={form.estimatedHours} onChange={e => setForm(p => ({ ...p, estimatedHours: e.target.value }))} />
          {errors.estimatedHours && <span className="form-error">{errors.estimatedHours}</span>}
        </div>
        {editTopic && (
          <div className="form-group">
            <label>Completion Percentage</label>
            <input type="number" className="form-input" min="0" max="100"
              value={form.completionPercentage} onChange={e => setForm(p => ({ ...p, completionPercentage: e.target.value }))} />
          </div>
        )}
      </Modal>

      <DeleteConfirm isOpen={!!deleteId} onClose={() => setDeleteId(null)}
        onConfirm={() => { if (deleteId) deleteTopic(deleteId); setDeleteId(null); }}
        title="Delete Topic?" message="This topic will be permanently removed." />
    </div>
  );
}
