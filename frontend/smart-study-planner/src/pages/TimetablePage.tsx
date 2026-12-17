import React, { useState, useMemo } from 'react';
import {
  Check, X as XIcon, Pause, Lock, Unlock, Trash2, Edit2,
  Sparkles, Calendar, ChevronLeft, ChevronRight
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { StudySession } from '../data/types';
import { addDays, formatDate, parseDate, todayStr, weekStartStr } from '../data/types';
import Modal from '../components/Modal';

export default function TimetablePage() {
  const {
    sessions, subjects, topics, regenerateTimetable,
    markSessionComplete, markSessionMissed, postponeSession,
    toggleSessionLock, deleteSession, updateSession
  } = useApp();

  const [activeTab, setActiveTab] = useState<'daily' | 'weekly'>('weekly');
  const [generating, setGenerating] = useState(false);
  const [weekOffset, setWeekOffset] = useState(0);
  const [editSession, setEditSession] = useState<StudySession | null>(null);
  const [editForm, setEditForm] = useState({
    subjectId: '', topicId: '', startTime: '', endTime: '',
    type: 'Learning' as StudySession['type'],
    priority: 'Medium' as StudySession['priority'],
  });

  const today = todayStr();

  // Days (YYYY-MM-DD) of the week being viewed, Monday first
  const weekStart = addDays(weekStartStr(today), weekOffset * 7);
  const weekDays = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));

  const dayNames = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  // Hours shown in the weekly grid: 08:00-18:00, extended to fit any session in this week
  const slotHours = new Set(Array.from({ length: 11 }, (_, i) => i + 8));
  sessions.forEach(s => { if (weekDays.includes(s.date)) slotHours.add(Number(s.startTime.slice(0, 2))); });
  const timeSlots = [...slotHours].sort((a, b) => a - b).map(h => `${String(h).padStart(2, '0')}:00`);

  // Daily view date
  const [dailyDate, setDailyDate] = useState(today);
  const dailySessions = useMemo(() =>
    sessions.filter(s => s.date === dailyDate).sort((a, b) => a.startTime.localeCompare(b.startTime)),
    [sessions, dailyDate]
  );

  const getSubjectName = (id: string) => subjects.find(s => s.id === id)?.name || '';
  const getSubjectColor = (id: string) => subjects.find(s => s.id === id)?.color || '#6366f1';
  const getTopicName = (id: string | null) => topics.find(t => t.id === id)?.name || '';

  const getSessionsForSlot = (date: string, hour: string) => {
    return sessions
      .filter(s => s.date === date && s.startTime.slice(0, 2) === hour.slice(0, 2))
      .sort((a, b) => a.startTime.localeCompare(b.startTime));
  };

  const statusClass = (s: string) =>
    s === 'Completed' ? 'completed' : s === 'Missed' ? 'missed' : s === 'Postponed' ? 'postponed' : '';

  const statusBadgeClass = (s: string) =>
    s === 'Completed' ? 'badge-success' : s === 'Missed' ? 'badge-danger' :
    s === 'Postponed' ? 'badge-warning' : 'badge-info';

  const handleGenerate = async () => {
    setGenerating(true);
    await regenerateTimetable();
    setGenerating(false);
  };

  const openEditSession = (s: StudySession) => {
    setEditSession(s);
    setEditForm({
      subjectId: s.subjectId,
      topicId: s.topicId ?? '',
      startTime: s.startTime,
      endTime: s.endTime,
      type: s.type,
      priority: s.priority,
    });
  };

  const handleSaveSession = () => {
    if (editSession) {
      updateSession({
        ...editSession,
        ...editForm,
      });
      setEditSession(null);
    }
  };

  const subjectTopics = useMemo(() =>
    topics.filter(t => t.subjectId === editForm.subjectId),
    [topics, editForm.subjectId]
  );

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Study Timetable</h1>
          <p className="page-subtitle">Plan and manage your study schedule</p>
        </div>
        <div className="page-actions">
          <button
            className="btn btn-primary"
            onClick={handleGenerate}
            disabled={generating}
          >
            {generating ? (
              <>
                <div className="loading-spinner" style={{ width: 16, height: 16, borderWidth: 2 }} />
                Generating...
              </>
            ) : (
              <>
                <Sparkles size={16} />
                Generate New Timetable
              </>
            )}
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="tabs">
        <button className={`tab ${activeTab === 'daily' ? 'active' : ''}`} onClick={() => setActiveTab('daily')}>
          Daily View
        </button>
        <button className={`tab ${activeTab === 'weekly' ? 'active' : ''}`} onClick={() => setActiveTab('weekly')}>
          Weekly View
        </button>
      </div>

      {generating && (
        <div className="loading-overlay" style={{ minHeight: 300 }}>
          <div className="loading-spinner" />
          <div className="loading-text">Generating your optimized study timetable...</div>
          <div style={{ fontSize: '0.78rem', color: 'var(--color-text-muted)' }}>
            Analyzing your subjects, availability, and exam dates
          </div>
        </div>
      )}

      {!generating && activeTab === 'daily' && (
        <div>
          {/* Date Navigation */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-lg)', marginBottom: 'var(--space-xl)' }}>
            <button className="btn btn-ghost btn-icon" onClick={() => {
              setDailyDate(addDays(dailyDate, -1));
            }}>
              <ChevronLeft size={18} />
            </button>
            <div style={{ textAlign: 'center' }}>
              <div style={{ fontWeight: 600, fontSize: '1.05rem' }}>
                {formatDate(dailyDate, { weekday: 'long', month: 'long', day: 'numeric' })}
              </div>
              {dailyDate === today && <span className="badge badge-primary" style={{ marginTop: 4 }}>Today</span>}
            </div>
            <button className="btn btn-ghost btn-icon" onClick={() => {
              setDailyDate(addDays(dailyDate, 1));
            }}>
              <ChevronRight size={18} />
            </button>
          </div>

          {/* Daily Sessions */}
          <div className="session-list">
            {dailySessions.map(session => {
              const subColor = getSubjectColor(session.subjectId);
              return (
                <div className="session-card" key={session.id}>
                  <div className="session-time">
                    <div className="session-time-value">{session.startTime}</div>
                    <div className="session-time-range">{session.startTime} - {session.endTime}</div>
                  </div>
                  <div className="session-divider" style={{ backgroundColor: subColor }} />
                  <div className="session-info">
                    <div className="session-subject">{getSubjectName(session.subjectId)}</div>
                    <div className="session-topic">{getTopicName(session.topicId)}</div>
                  </div>
                  <div className="session-badges">
                    <span className={`badge ${statusBadgeClass(session.status)}`}>{session.status}</span>
                    <span className="badge badge-neutral">{session.type}</span>
                    {session.locked && <Lock size={14} style={{ color: 'var(--color-warning)' }} />}
                  </div>
                  <div className="session-actions">
                    {session.status === 'Upcoming' && (
                      <>
                        <button className="btn btn-success btn-xs" onClick={() => markSessionComplete(session.id)} title="Complete">
                          <Check size={14} />
                        </button>
                        <button className="btn btn-danger btn-xs" onClick={() => markSessionMissed(session.id)} title="Missed">
                          <XIcon size={14} />
                        </button>
                        <button className="btn btn-warning btn-xs" onClick={() => postponeSession(session.id)} title="Postpone">
                          <Pause size={14} />
                        </button>
                      </>
                    )}
                    <button className="btn btn-ghost btn-xs" onClick={() => toggleSessionLock(session.id)}
                      title={session.locked ? 'Unlock' : 'Lock'}>
                      {session.locked ? <Unlock size={14} /> : <Lock size={14} />}
                    </button>
                    <button className="btn btn-ghost btn-xs" onClick={() => openEditSession(session)}><Edit2 size={14} /></button>
                    <button className="btn btn-ghost btn-xs" onClick={() => deleteSession(session.id)}><Trash2 size={14} /></button>
                  </div>
                </div>
              );
            })}
            {dailySessions.length === 0 && (
              <div className="empty-state">
                <Calendar size={48} />
                <h3>No sessions scheduled</h3>
                <p>No study sessions are scheduled for this day</p>
              </div>
            )}
          </div>
        </div>
      )}

      {!generating && activeTab === 'weekly' && (
        <div>
          {/* Week Navigation */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 'var(--space-lg)' }}>
            <button className="btn btn-ghost btn-sm" onClick={() => setWeekOffset(w => w - 1)}>
              <ChevronLeft size={16} /> Previous Week
            </button>
            <div style={{ fontWeight: 600 }}>
              {formatDate(weekDays[0], { month: 'short', day: 'numeric' })} — {formatDate(weekDays[6], { month: 'short', day: 'numeric', year: 'numeric' })}
            </div>
            <button className="btn btn-ghost btn-sm" onClick={() => setWeekOffset(w => w + 1)}>
              Next Week <ChevronRight size={16} />
            </button>
          </div>

          {/* Weekly Grid */}
          <div style={{ overflowX: 'auto' }}>
            <div className="timetable-grid">
              {/* Header Row */}
              <div className="timetable-header-cell">Time</div>
              {weekDays.map((d, i) => (
                <div key={i} className={`timetable-header-cell ${d === today ? 'today' : ''}`}>
                  <div>{dayNames[i]}</div>
                  <div style={{ fontSize: '0.82rem', fontWeight: 700 }}>{parseDate(d).getDate()}</div>
                </div>
              ))}

              {/* Time Slots */}
              {timeSlots.map(slot => (
                <React.Fragment key={slot}>
                  <div className="timetable-time-cell">{slot}</div>
                  {weekDays.map((d, i) => {
                    const dateStr = d;
                    const slotSessions = getSessionsForSlot(dateStr, slot);
                    return (
                      <div key={i} className="timetable-cell">
                        {slotSessions.map(s => (
                          <div
                            key={s.id}
                            className={`timetable-session ${statusClass(s.status)}`}
                            style={{
                              borderLeftColor: getSubjectColor(s.subjectId),
                              background: s.status === 'Completed' ? 'var(--color-success-muted)' :
                                s.status === 'Missed' ? 'var(--color-danger-muted)' :
                                s.status === 'Postponed' ? 'var(--color-warning-muted)' :
                                `${getSubjectColor(s.subjectId)}20`,
                            }}
                            onClick={() => openEditSession(s)}
                          >
                            <div className="timetable-session-subject">{getSubjectName(s.subjectId)}</div>
                            <div className="timetable-session-topic">{getTopicName(s.topicId)}</div>
                            <div className="timetable-session-time">
                              {s.startTime} - {s.endTime}
                              {s.locked && ' 🔒'}
                            </div>
                          </div>
                        ))}
                      </div>
                    );
                  })}
                </React.Fragment>
              ))}
            </div>
          </div>

          {/* Legend */}
          <div style={{ display: 'flex', gap: 'var(--space-xl)', marginTop: 'var(--space-lg)', flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-sm)', fontSize: '0.78rem', color: 'var(--color-text-muted)' }}>
              <div style={{ width: 12, height: 12, borderRadius: 3, background: 'var(--color-primary-muted)', border: '2px solid var(--color-primary)' }} />
              Upcoming
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-sm)', fontSize: '0.78rem', color: 'var(--color-text-muted)' }}>
              <div style={{ width: 12, height: 12, borderRadius: 3, background: 'var(--color-success-muted)', border: '2px solid var(--color-success)' }} />
              Completed
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-sm)', fontSize: '0.78rem', color: 'var(--color-text-muted)' }}>
              <div style={{ width: 12, height: 12, borderRadius: 3, background: 'var(--color-danger-muted)', border: '2px solid var(--color-danger)' }} />
              Missed
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-sm)', fontSize: '0.78rem', color: 'var(--color-text-muted)' }}>
              <div style={{ width: 12, height: 12, borderRadius: 3, background: 'var(--color-warning-muted)', border: '2px solid var(--color-warning)' }} />
              Postponed
            </div>
          </div>
        </div>
      )}

      {/* Edit Session Modal */}
      <Modal isOpen={!!editSession} onClose={() => setEditSession(null)} title="Edit Study Session"
        footer={
          <>
            <button className="btn btn-secondary" onClick={() => setEditSession(null)}>Cancel</button>
            <button className="btn btn-primary" onClick={handleSaveSession}>Save Changes</button>
          </>
        }
      >
        <div className="form-group">
          <label>Subject</label>
          <select className="form-input" value={editForm.subjectId}
            onChange={e => setEditForm(p => ({ ...p, subjectId: e.target.value, topicId: '' }))}>
            {subjects.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </div>
        <div className="form-group">
          <label>Topic</label>
          <select className="form-input" value={editForm.topicId}
            onChange={e => setEditForm(p => ({ ...p, topicId: e.target.value }))}>
            <option value="">No specific topic</option>
            {subjectTopics.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-md)' }}>
          <div className="form-group">
            <label>Start Time</label>
            <input type="time" className="form-input" value={editForm.startTime}
              onChange={e => setEditForm(p => ({ ...p, startTime: e.target.value }))} />
          </div>
          <div className="form-group">
            <label>End Time</label>
            <input type="time" className="form-input" value={editForm.endTime}
              onChange={e => setEditForm(p => ({ ...p, endTime: e.target.value }))} />
          </div>
        </div>
        <div className="form-group">
          <label>Session Type</label>
          <select className="form-input" value={editForm.type}
            onChange={e => setEditForm(p => ({ ...p, type: e.target.value as StudySession['type'] }))}>
            <option value="Learning">Learning</option>
            <option value="Practice">Practice</option>
            <option value="Revision">Revision</option>
            <option value="Assignment">Assignment</option>
            <option value="Catch-up">Catch-up</option>
          </select>
        </div>
        <div className="form-group">
          <label>Priority</label>
          <select className="form-input" value={editForm.priority}
            onChange={e => setEditForm(p => ({ ...p, priority: e.target.value as StudySession['priority'] }))}>
            <option value="Low">Low</option>
            <option value="Medium">Medium</option>
            <option value="High">High</option>
            <option value="Urgent">Urgent</option>
          </select>
        </div>
        {editSession && (
          <div style={{ display: 'flex', gap: 'var(--space-sm)', flexWrap: 'wrap' }}>
            {editSession.status === 'Upcoming' && (
              <>
                <button className="btn btn-success btn-sm" onClick={() => { markSessionComplete(editSession.id); setEditSession(null); }}>
                  <Check size={14} /> Mark Complete
                </button>
                <button className="btn btn-danger btn-sm" onClick={() => { markSessionMissed(editSession.id); setEditSession(null); }}>
                  <XIcon size={14} /> Mark Missed
                </button>
                <button className="btn btn-warning btn-sm" onClick={() => { postponeSession(editSession.id); setEditSession(null); }}>
                  <Pause size={14} /> Postpone
                </button>
              </>
            )}
            <button className="btn btn-ghost btn-sm" onClick={() => { toggleSessionLock(editSession.id); setEditSession(null); }}>
              {editSession.locked ? <><Unlock size={14} /> Unlock</> : <><Lock size={14} /> Lock</>}
            </button>
          </div>
        )}
      </Modal>
    </div>
  );
}
