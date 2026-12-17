import { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Search, Edit2, Trash2, ListTodo, Clock, Brain } from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { Task } from '../data/types';
import { formatDate } from '../data/types';
import Modal from '../components/Modal';
import DeleteConfirm from '../components/DeleteConfirm';

export default function TasksPage() {
  const { tasks, subjects, addTask, updateTask, deleteTask } = useApp();
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [subjectFilter, setSubjectFilter] = useState('all');
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editTask, setEditTask] = useState<Task | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [form, setForm] = useState({
    title: '', subjectId: '', dueDate: '', estimatedHours: '',
    priority: 'Medium' as Task['priority'], status: 'Pending' as Task['status'],
  });
  const [errors, setErrors] = useState<Record<string, string>>({});

  const filtered = useMemo(() =>
    tasks.filter(t => {
      const matchSearch = t.title.toLowerCase().includes(search.toLowerCase());
      const matchSubject = subjectFilter === 'all' || t.subjectId === subjectFilter;
      const matchPriority = priorityFilter === 'all' || t.priority === priorityFilter;
      const matchStatus = statusFilter === 'all' || t.status === statusFilter;
      return matchSearch && matchSubject && matchPriority && matchStatus;
    }),
    [tasks, search, subjectFilter, priorityFilter, statusFilter]
  );

  const getSubjectName = (id: string) => subjects.find(s => s.id === id)?.name || '';

  const openAdd = () => {
    setEditTask(null);
    setForm({ title: '', subjectId: subjects[0]?.id || '', dueDate: '', estimatedHours: '', priority: 'Medium', status: 'Pending' });
    setErrors({});
    setModalOpen(true);
  };

  const openEdit = (t: Task) => {
    setEditTask(t);
    setForm({ title: t.title, subjectId: t.subjectId, dueDate: t.dueDate, estimatedHours: String(t.estimatedHours), priority: t.priority, status: t.status });
    setErrors({});
    setModalOpen(true);
  };

  const validate = () => {
    const errs: Record<string, string> = {};
    if (!form.title.trim()) errs.title = 'Task title is required';
    if (!form.subjectId) errs.subjectId = 'Subject is required';
    if (!form.dueDate) errs.dueDate = 'Due date is required';
    if (!form.estimatedHours || isNaN(Number(form.estimatedHours))) errs.estimatedHours = 'Valid hours required';
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSave = () => {
    if (!validate()) return;
    const data = {
      title: form.title, subjectId: form.subjectId, dueDate: form.dueDate,
      estimatedHours: Number(form.estimatedHours), priority: form.priority, status: form.status,
    };
    if (editTask) {
      updateTask({ ...data, id: editTask.id });
    } else {
      addTask(data);
    }
    setModalOpen(false);
  };

  const priorityClass = (p: string) =>
    p === 'Urgent' ? 'badge-danger' : p === 'High' ? 'badge-warning' : p === 'Medium' ? 'badge-info' : 'badge-neutral';

  const statusClass = (s: string) =>
    s === 'Completed' ? 'badge-success' : s === 'In Progress' ? 'badge-info' :
    s === 'Missed' ? 'badge-danger' : s === 'Postponed' ? 'badge-warning' : 'badge-neutral';

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Tasks & Assignments</h1>
          <p className="page-subtitle">Track and manage all your tasks</p>
        </div>
        <button className="btn btn-primary" onClick={openAdd}>
          <Plus size={16} /> Add Task
        </button>
      </div>

      <div className="filter-bar">
        <div className="search-wrapper">
          <Search size={16} />
          <input className="search-input" placeholder="Search tasks..." value={search} onChange={e => setSearch(e.target.value)} />
        </div>
        <select className="filter-select" value={subjectFilter} onChange={e => setSubjectFilter(e.target.value)}>
          <option value="all">All Subjects</option>
          {subjects.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
        <select className="filter-select" value={priorityFilter} onChange={e => setPriorityFilter(e.target.value)}>
          <option value="all">All Priorities</option>
          <option value="Urgent">Urgent</option>
          <option value="High">High</option>
          <option value="Medium">Medium</option>
          <option value="Low">Low</option>
        </select>
        <select className="filter-select" value={statusFilter} onChange={e => setStatusFilter(e.target.value)}>
          <option value="all">All Status</option>
          <option value="Pending">Pending</option>
          <option value="In Progress">In Progress</option>
          <option value="Completed">Completed</option>
          <option value="Missed">Missed</option>
          <option value="Postponed">Postponed</option>
        </select>
      </div>

      {/* Task Table */}
      <div className="card">
        <div className="table-container">
          <table>
            <thead>
              <tr>
                <th>Task</th>
                <th>Subject</th>
                <th>Due Date</th>
                <th>Est. Hours</th>
                <th>Priority</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map(task => (
                <tr key={task.id}>
                  <td style={{ fontWeight: 500, color: 'var(--color-text-primary)' }}>{task.title}</td>
                  <td>{getSubjectName(task.subjectId)}</td>
                  <td>{formatDate(task.dueDate, { month: 'short', day: 'numeric' })}</td>
                  <td><Clock size={13} style={{ marginRight: 4, verticalAlign: 'middle' }} />{task.estimatedHours}h</td>
                  <td><span className={`badge ${priorityClass(task.priority)}`}>{task.priority}</span></td>
                  <td><span className={`badge ${statusClass(task.status)}`}>{task.status}</span></td>
                  <td>
                    <div style={{ display: 'flex', gap: 4 }}>
                      <button className="btn btn-primary btn-xs" onClick={() => navigate(`/quiz?task=${task.id}`)} title="Take or retake quiz">
                          <Brain size={13} />
                        </button>
                      <button className="btn btn-ghost btn-xs" onClick={() => openEdit(task)}><Edit2 size={13} /></button>
                      <button className="btn btn-ghost btn-xs" onClick={() => setDeleteId(task.id)}><Trash2 size={13} /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {filtered.length === 0 && (
          <div className="empty-state">
            <ListTodo size={48} />
            <h3>No tasks found</h3>
            <p>Add tasks to keep track of your assignments and deadlines</p>
          </div>
        )}
      </div>

      {/* Add/Edit Modal */}
      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title={editTask ? 'Edit Task' : 'Add Task'}
        footer={
          <>
            <button className="btn btn-secondary" onClick={() => setModalOpen(false)}>Cancel</button>
            <button className="btn btn-primary" onClick={handleSave}>{editTask ? 'Update' : 'Add Task'}</button>
          </>
        }
      >
        <div className="form-group">
          <label>Task Title</label>
          <input className={`form-input ${errors.title ? 'error' : ''}`} placeholder="e.g., Complete SQL Assignment"
            value={form.title} onChange={e => setForm(p => ({ ...p, title: e.target.value }))} />
          {errors.title && <span className="form-error">{errors.title}</span>}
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
          <label>Due Date</label>
          <input type="date" className={`form-input ${errors.dueDate ? 'error' : ''}`}
            value={form.dueDate} onChange={e => setForm(p => ({ ...p, dueDate: e.target.value }))} />
          {errors.dueDate && <span className="form-error">{errors.dueDate}</span>}
        </div>
        <div className="form-group">
          <label>Estimated Hours</label>
          <input type="number" className={`form-input ${errors.estimatedHours ? 'error' : ''}`} placeholder="e.g., 3"
            value={form.estimatedHours} onChange={e => setForm(p => ({ ...p, estimatedHours: e.target.value }))} />
          {errors.estimatedHours && <span className="form-error">{errors.estimatedHours}</span>}
        </div>
        <div className="form-group">
          <label>Priority</label>
          <select className="form-input" value={form.priority}
            onChange={e => setForm(p => ({ ...p, priority: e.target.value as Task['priority'] }))}>
            <option value="Low">Low</option>
            <option value="Medium">Medium</option>
            <option value="High">High</option>
            <option value="Urgent">Urgent</option>
          </select>
        </div>
        {editTask && (
          <div className="form-group">
            <label>Status</label>
            <select className="form-input" value={form.status}
              onChange={e => setForm(p => ({ ...p, status: e.target.value as Task['status'] }))}>
              <option value="Pending">Pending</option>
              <option value="In Progress">In Progress</option>
              <option value="Completed" disabled>Completed (quiz submitted)</option>
              <option value="Missed">Missed</option>
              <option value="Postponed">Postponed</option>
            </select>
          </div>
        )}
      </Modal>

      <DeleteConfirm isOpen={!!deleteId} onClose={() => setDeleteId(null)}
        onConfirm={() => { if (deleteId) deleteTask(deleteId); setDeleteId(null); }}
        title="Delete Task?" message="This task will be permanently removed." />
    </div>
  );
}
