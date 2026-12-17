import { Clock, CheckCircle, TrendingUp, BookOpen } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { addDays, sessionMinutes, todayStr, totalHours, weekStartStr } from '../data/types';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, LineChart, Line, Legend,
} from 'recharts';

const CHART_COLORS = ['#6366f1', '#8b5cf6', '#ec4899', '#f59e0b', '#10b981', '#3b82f6'];

export default function ProgressPage() {
  const { subjects, sessions, topics } = useApp();

  // This week (Monday to today)
  const today = todayStr();
  const weekDates = Array.from({ length: 7 }, (_, i) => addDays(weekStartStr(today), i));
  const allSessionsThisWeek = sessions.filter(s => s.date >= weekDates[0] && s.date <= today);
  const completedSessions = allSessionsThisWeek.filter(s => s.status === 'Completed');
  const totalStudyHours = totalHours(allSessionsThisWeek);
  const completedStudyHours = totalHours(completedSessions);
  const weeklyProgress = allSessionsThisWeek.length > 0
    ? Math.round((completedSessions.length / allSessionsThisWeek.length) * 100) : 0;

  // Subject-wise progress
  const subjectProgress = subjects.map(s => ({
    name: s.name.split(' ').slice(0, 2).join(' '),
    fullName: s.name,
    completionPercentage: s.completionPercentage,
    color: s.color,
    totalTopics: topics.filter(t => t.subjectId === s.id).length,
    completedTopics: topics.filter(t => t.subjectId === s.id && t.completionPercentage === 100).length,
    studyHours: totalHours(sessions.filter(ses => ses.subjectId === s.id && ses.status === 'Completed')),
  }));

  // Planned vs Completed (by day)
  const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const planVsComplete = days.map((day, i) => {
    const daySessions = sessions.filter(s => s.date === weekDates[i]);
    const minutes = (list: typeof sessions) => list.reduce((sum, s) => sum + sessionMinutes(s), 0);
    return { day, planned: minutes(daySessions), completed: minutes(daySessions.filter(s => s.status === 'Completed')) };
  });

  // Pie data for session types
  const sessionTypes = ['Learning', 'Practice', 'Revision', 'Assignment', 'Catch-up'];
  const typeData = sessionTypes.map((type, i) => ({
    name: type,
    value: completedSessions.filter(s => s.type === type).length,
    color: CHART_COLORS[i],
  })).filter(d => d.value > 0);

  // Activity data (study minutes per day this week)
  const activityData = Array.from({ length: 7 }, (_, i) => {
    const mins = sessions
      .filter(s => s.date === weekDates[i] && s.status === 'Completed')
      .reduce((sum, s) => sum + sessionMinutes(s), 0);
    return { day: days[i], minutes: mins };
  });

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Study Progress</h1>
          <p className="page-subtitle">Track your study performance and habits</p>
        </div>
      </div>

      {/* Overall Stats */}
      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-icon primary"><Clock size={22} /></div>
          <div>
            <div className="stat-value">{totalStudyHours.toFixed(1)}h</div>
            <div className="stat-label">Planned This Week</div>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon success"><CheckCircle size={22} /></div>
          <div>
            <div className="stat-value">{completedStudyHours.toFixed(1)}h</div>
            <div className="stat-label">Completed Hours</div>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon info"><TrendingUp size={22} /></div>
          <div>
            <div className="stat-value">{weeklyProgress}%</div>
            <div className="stat-label">Weekly Completion</div>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon warning"><BookOpen size={22} /></div>
          <div>
            <div className="stat-value">{completedSessions.length}</div>
            <div className="stat-label">Sessions Completed</div>
          </div>
        </div>
      </div>

      <div className="grid-2">
        {/* Planned vs Completed */}
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Planned vs Completed</h2>
          </div>
          <div className="chart-container" style={{ height: 280 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={planVsComplete} barGap={4}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
                <XAxis dataKey="day" tick={{ fill: 'var(--color-text-muted)', fontSize: 12 }} />
                <YAxis tick={{ fill: 'var(--color-text-muted)', fontSize: 12 }} unit="min" />
                <Tooltip
                  contentStyle={{
                    background: 'var(--color-surface)',
                    border: '1px solid var(--color-border)',
                    borderRadius: '8px',
                    color: 'var(--color-text-primary)',
                  }}
                />
                <Legend />
                <Bar dataKey="planned" fill="#6366f1" radius={[4, 4, 0, 0]} name="Planned (min)" />
                <Bar dataKey="completed" fill="#10b981" radius={[4, 4, 0, 0]} name="Completed (min)" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Session Types */}
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Study Activity Types</h2>
          </div>
          <div className="chart-container" style={{ height: 280 }}>
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={typeData}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={100}
                  paddingAngle={3}
                  dataKey="value"
                >
                  {typeData.map((entry, i) => (
                    <Cell key={i} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    background: 'var(--color-surface)',
                    border: '1px solid var(--color-border)',
                    borderRadius: '8px',
                    color: 'var(--color-text-primary)',
                  }}
                />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Subject-wise Progress */}
      <div className="card" style={{ marginTop: 'var(--space-xl)' }}>
        <div className="card-header">
          <h2 className="card-title">Subject-wise Progress</h2>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-lg)' }}>
          {subjectProgress.map((sp, i) => (
            <div key={i} style={{
              padding: 'var(--space-lg)',
              background: 'var(--color-bg-tertiary)',
              borderRadius: 'var(--radius-md)',
              border: '1px solid var(--color-border)',
            }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 'var(--space-md)', flexWrap: 'wrap', gap: 'var(--space-sm)' }}>
                <div>
                  <div style={{ fontSize: '0.95rem', fontWeight: 600 }}>{sp.fullName}</div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--color-text-muted)' }}>
                    {sp.completedTopics}/{sp.totalTopics} topics completed • {sp.studyHours.toFixed(1)}h studied
                  </div>
                </div>
                <span style={{ fontSize: '1.1rem', fontWeight: 700, color: sp.color }}>
                  {sp.completionPercentage}%
                </span>
              </div>
              <div className="progress-bar lg">
                <div className="progress-fill" style={{
                  width: `${sp.completionPercentage}%`,
                  background: `linear-gradient(90deg, ${sp.color}, ${sp.color}cc)`,
                }} />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Study Activity */}
      <div className="card" style={{ marginTop: 'var(--space-xl)' }}>
        <div className="card-header">
          <h2 className="card-title">Study Activity This Week</h2>
        </div>
        <div className="chart-container" style={{ height: 250 }}>
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={activityData}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
              <XAxis dataKey="day" tick={{ fill: 'var(--color-text-muted)', fontSize: 12 }} />
              <YAxis tick={{ fill: 'var(--color-text-muted)', fontSize: 12 }} unit="min" />
              <Tooltip
                contentStyle={{
                  background: 'var(--color-surface)',
                  border: '1px solid var(--color-border)',
                  borderRadius: '8px',
                  color: 'var(--color-text-primary)',
                }}
              />
              <Line type="monotone" dataKey="minutes" stroke="#6366f1" strokeWidth={2}
                dot={{ fill: '#6366f1', r: 4 }} name="Minutes Studied" />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
