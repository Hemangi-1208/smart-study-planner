import { useNavigate } from 'react-router-dom';
import {
  Clock, CheckCircle, AlertCircle, TrendingUp, Calendar, Check, Pause
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { daysRemaining, formatDate, todayStr, totalHours } from '../data/types';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer
} from 'recharts';

export default function DashboardPage() {
  const { subjects, topics, sessions, exams, tasks, markSessionComplete, postponeSession } = useApp();
  const navigate = useNavigate();
  const today = todayStr();

  // Today's sessions
  const todaySessions = sessions
    .filter(s => s.date === today)
    .sort((a, b) => a.startTime.localeCompare(b.startTime));
  const completedSessions = todaySessions.filter(s => s.status === 'Completed');
  const totalToday = todaySessions.length;
  const remainingToday = todaySessions.filter(s => s.status === 'Upcoming').length;
  const progressPct = totalToday > 0 ? Math.round((completedSessions.length / totalToday) * 100) : 0;

  // Upcoming deadlines
  const upcomingTasks = tasks
    .filter(t => t.status !== 'Completed')
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
    .slice(0, 4);

  // Subject progress for chart
  const chartData = subjects.map(s => ({
    name: s.name.split(' ').slice(0, 2).join(' '),
    completed: s.completionPercentage,
    remaining: 100 - s.completionPercentage,
  }));

  const getSubjectName = (subId: string) => subjects.find(s => s.id === subId)?.name || '';
  const getSubjectColor = (subId: string) => subjects.find(s => s.id === subId)?.color || '#6366f1';
  const getTopicName = (topId: string | null) => topics.find(t => t.id === topId)?.name || '';

  return (
    <div>
      {/* Stats Grid */}
      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-icon primary"><Clock size={22} /></div>
          <div>
            <div className="stat-value">{totalHours(todaySessions)}h</div>
            <div className="stat-label">Study Time Planned</div>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon success"><CheckCircle size={22} /></div>
          <div>
            <div className="stat-value">{totalHours(completedSessions)}h</div>
            <div className="stat-label">Completed Today</div>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon warning"><AlertCircle size={22} /></div>
          <div>
            <div className="stat-value">{remainingToday}</div>
            <div className="stat-label">Sessions Remaining</div>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon info"><TrendingUp size={22} /></div>
          <div>
            <div className="stat-value">{progressPct}%</div>
            <div className="stat-label">Today's Progress</div>
          </div>
        </div>
      </div>

      <div className="grid-2">
        {/* Today's Study Plan */}
        <div className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Today's Study Plan</h2>
              <p className="card-subtitle">{todaySessions.length} sessions scheduled</p>
            </div>
            <button className="btn btn-ghost btn-sm" onClick={() => navigate('/timetable')}>
              View All
            </button>
          </div>
          <div className="session-list">
            {todaySessions.map(session => {
              const subName = getSubjectName(session.subjectId);
              const subColor = getSubjectColor(session.subjectId);
              return (
                <div className="session-card" key={session.id}>
                  <div className="session-time">
                    <div className="session-time-value">{session.startTime}</div>
                    <div className="session-time-range">{session.startTime} - {session.endTime}</div>
                  </div>
                  <div className="session-divider" style={{ backgroundColor: subColor }} />
                  <div className="session-info">
                    <div className="session-subject">{subName}</div>
                    <div className="session-topic">
                      {session.type}{getTopicName(session.topicId) && ` • ${getTopicName(session.topicId)}`}
                    </div>
                  </div>
                  <div className="session-badges">
                    <span className={`badge ${
                      session.status === 'Completed' ? 'badge-success' :
                      session.status === 'Missed' ? 'badge-danger' :
                      session.status === 'Postponed' ? 'badge-warning' : 'badge-info'
                    }`}>
                      {session.status}
                    </span>
                  </div>
                  {session.status === 'Upcoming' && (
                    <div className="session-actions">
                      <button
                        className="btn btn-success btn-xs"
                        onClick={() => markSessionComplete(session.id)}
                        title="Mark Complete"
                      >
                        <Check size={14} />
                      </button>
                      <button
                        className="btn btn-warning btn-xs"
                        onClick={() => postponeSession(session.id)}
                        title="Postpone"
                      >
                        <Pause size={14} />
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
            {todaySessions.length === 0 && (
              <div className="empty-state">
                <Calendar size={40} />
                <h3>No sessions today</h3>
                <p>Add your subjects and topics, then generate a timetable</p>
                <button className="btn btn-primary btn-sm" onClick={() => navigate('/timetable')}>Go to Timetable</button>
              </div>
            )}
          </div>
        </div>

        {/* Right Column */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-xl)' }}>
          {/* Upcoming Exams */}
          <div className="card">
            <div className="card-header">
              <div>
                <h2 className="card-title">Upcoming Exams</h2>
                <p className="card-subtitle">{exams.length} exams scheduled</p>
              </div>
              <button className="btn btn-ghost btn-sm" onClick={() => navigate('/exams')}>
                View All
              </button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-md)' }}>
              {exams.slice(0, 3).map(exam => {
                const days = daysRemaining(exam.date);
                const subColor = getSubjectColor(exam.subjectId);
                return (
                  <div key={exam.id} style={{
                    display: 'flex', alignItems: 'center', gap: 'var(--space-lg)',
                    padding: 'var(--space-md)', background: 'var(--color-bg-tertiary)',
                    borderRadius: 'var(--radius-md)', border: '1px solid var(--color-border)',
                  }}>
                    <div style={{
                      width: 44, height: 44, borderRadius: 'var(--radius-md)',
                      background: `${subColor}20`, color: subColor,
                      display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
                    }}>
                      <Calendar size={20} />
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: '0.88rem', fontWeight: 600 }}>{exam.name}</div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--color-text-muted)' }}>
                        {days} days remaining
                      </div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <div style={{ fontSize: '0.88rem', fontWeight: 700, color: subColor }}>{exam.completionPercentage}%</div>
                      <div style={{ fontSize: '0.72rem', color: 'var(--color-text-muted)' }}>Complete</div>
                    </div>
                  </div>
                );
              })}
              {exams.length === 0 && (
                <p className="card-subtitle">No upcoming exams. Add subjects with exam dates to see them here.</p>
              )}
            </div>
          </div>

          {/* Upcoming Deadlines */}
          <div className="card">
            <div className="card-header">
              <div>
                <h2 className="card-title">Upcoming Deadlines</h2>
                <p className="card-subtitle">Tasks due soon</p>
              </div>
              <button className="btn btn-ghost btn-sm" onClick={() => navigate('/tasks')}>
                View All
              </button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-sm)' }}>
              {upcomingTasks.map(task => {
                const priorityClass = task.priority === 'Urgent' ? 'badge-danger' :
                  task.priority === 'High' ? 'badge-warning' :
                  task.priority === 'Medium' ? 'badge-info' : 'badge-neutral';
                return (
                  <div key={task.id} style={{
                    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                    padding: 'var(--space-md)', background: 'var(--color-bg-tertiary)',
                    borderRadius: 'var(--radius-md)', border: '1px solid var(--color-border)',
                  }}>
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div style={{ fontSize: '0.85rem', fontWeight: 500 }}>{task.title}</div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--color-text-muted)' }}>
                        {getSubjectName(task.subjectId)} • Due: {formatDate(task.dueDate, { month: 'short', day: 'numeric' })}
                      </div>
                    </div>
                    <span className={`badge ${priorityClass}`}>{task.priority}</span>
                  </div>
                );
              })}
              {upcomingTasks.length === 0 && <p className="card-subtitle">No pending tasks</p>}
            </div>
          </div>
        </div>
      </div>

      {/* Progress Overview */}
      <div className="card" style={{ marginTop: 'var(--space-xl)' }}>
        <div className="card-header">
          <div>
            <h2 className="card-title">Subject Progress Overview</h2>
            <p className="card-subtitle">Completion percentage by subject</p>
          </div>
        </div>
        <div className="chart-container" style={{ height: 280 }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} barSize={32}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
              <XAxis dataKey="name" tick={{ fill: 'var(--color-text-muted)', fontSize: 12 }} />
              <YAxis tick={{ fill: 'var(--color-text-muted)', fontSize: 12 }} domain={[0, 100]} />
              <Tooltip
                contentStyle={{
                  background: 'var(--color-surface)',
                  border: '1px solid var(--color-border)',
                  borderRadius: '8px',
                  color: 'var(--color-text-primary)',
                }}
              />
              <Bar dataKey="completed" fill="#6366f1" radius={[4, 4, 0, 0]} name="Completed %" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
