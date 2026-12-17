import {
  Clock, CheckCircle, XCircle, Pause, TrendingUp, TrendingDown,
  Star, Target, AlertTriangle
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { addDays, formatDate, todayStr, totalHours } from '../data/types';

export default function WeeklyReviewPage() {
  const { sessions, subjects, topics } = useApp();

  // Sessions from the last 7 days, including today
  const today = todayStr();
  const weekFrom = addDays(today, -6);
  const weekSessions = sessions.filter(s => s.date >= weekFrom && s.date <= today);

  const totalPlanned = weekSessions.length;
  const completed = weekSessions.filter(s => s.status === 'Completed').length;
  const missed = weekSessions.filter(s => s.status === 'Missed').length;
  const postponed = weekSessions.filter(s => s.status === 'Postponed').length;
  const completionPct = totalPlanned > 0 ? Math.round((completed / totalPlanned) * 100) : 0;

  const getSubjectName = (id: string) => subjects.find(s => s.id === id)?.name || '';

  // What went well - subjects with most completed sessions
  const completedBySubject = subjects.map(s => ({
    ...s,
    completedCount: weekSessions.filter(ses => ses.subjectId === s.id && ses.status === 'Completed').length,
    totalCount: weekSessions.filter(ses => ses.subjectId === s.id).length,
  })).filter(s => s.completedCount > 0).sort((a, b) => b.completedCount - a.completedCount);

  // Areas to improve - subjects with missed/postponed
  const struggleSubjects = subjects.map(s => {
    const subSessions = weekSessions.filter(ses => ses.subjectId === s.id);
    const missedCount = subSessions.filter(ses => ses.status === 'Missed' || ses.status === 'Postponed').length;
    return { ...s, missedCount, totalCount: subSessions.length };
  }).filter(s => s.missedCount > 0).sort((a, b) => b.missedCount - a.missedCount);

  // Low progress topics
  const lowProgressTopics = topics
    .filter(t => t.completionPercentage < 50)
    .sort((a, b) => a.completionPercentage - b.completionPercentage)
    .slice(0, 5);

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Weekly Review</h1>
          <p className="page-subtitle">Performance summary for {formatDate(weekFrom, { month: 'long', day: 'numeric' })} – {formatDate(today, { month: 'long', day: 'numeric', year: 'numeric' })}</p>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-icon primary"><Clock size={22} /></div>
          <div>
            <div className="stat-value">{totalHours(weekSessions)}h</div>
            <div className="stat-label">Total Planned</div>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon success"><CheckCircle size={22} /></div>
          <div>
            <div className="stat-value">{totalHours(weekSessions.filter(s => s.status === 'Completed'))}h</div>
            <div className="stat-label">Total Completed</div>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon danger" style={{ background: 'var(--color-danger-muted)', color: 'var(--color-danger)' }}>
            <XCircle size={22} />
          </div>
          <div>
            <div className="stat-value">{missed}</div>
            <div className="stat-label">Missed Sessions</div>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon warning"><Pause size={22} /></div>
          <div>
            <div className="stat-value">{postponed}</div>
            <div className="stat-label">Postponed</div>
          </div>
        </div>
      </div>

      {/* Overall Completion */}
      <div className="card" style={{ marginBottom: 'var(--space-xl)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-xl)', flexWrap: 'wrap' }}>
          <div style={{
            width: 100, height: 100, borderRadius: '50%',
            background: `conic-gradient(${completionPct >= 80 ? 'var(--color-success)' : completionPct >= 50 ? 'var(--color-primary)' : 'var(--color-warning)'} ${completionPct * 3.6}deg, var(--color-bg-tertiary) 0deg)`,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            flexShrink: 0,
          }}>
            <div style={{
              width: 80, height: 80, borderRadius: '50%',
              background: 'var(--color-surface)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              flexDirection: 'column',
            }}>
              <div style={{ fontSize: '1.4rem', fontWeight: 800 }}>{completionPct}%</div>
              <div style={{ fontSize: '0.68rem', color: 'var(--color-text-muted)' }}>Complete</div>
            </div>
          </div>
          <div>
            <h3 style={{ fontSize: '1.1rem', fontWeight: 600, marginBottom: 4 }}>
              {completionPct >= 80 ? 'Excellent Week!' : completionPct >= 60 ? 'Good Progress!' : 'Room for Improvement'}
            </h3>
            <p style={{ fontSize: '0.88rem', color: 'var(--color-text-muted)' }}>
              You completed {completed} out of {totalPlanned} planned study sessions this week.
              {missed > 0 && ` You missed ${missed} session${missed > 1 ? 's' : ''}.`}
              {postponed > 0 && ` ${postponed} session${postponed > 1 ? 's were' : ' was'} postponed.`}
            </p>
          </div>
        </div>
      </div>

      <div className="grid-2">
        {/* What Went Well */}
        <div className="card">
          <div className="review-section">
            <h3 className="review-section-title">
              <Star size={18} style={{ color: 'var(--color-success)' }} /> What Went Well
            </h3>
            {completedBySubject.map((s, i) => (
              <div className="review-item" key={i}>
                <div className="review-item-icon" style={{ background: 'var(--color-success-muted)', color: 'var(--color-success)' }}>
                  <CheckCircle size={14} />
                </div>
                <div>
                  <div style={{ fontSize: '0.88rem', fontWeight: 500 }}>{s.name}</div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--color-text-muted)' }}>
                    Completed {s.completedCount}/{s.totalCount} sessions • {s.completionPercentage}% overall progress
                  </div>
                </div>
              </div>
            ))}
            {completedBySubject.length === 0 && (
              <p style={{ color: 'var(--color-text-muted)', fontSize: '0.85rem' }}>No completed sessions this week</p>
            )}
            <div className="review-item" style={{ borderBottom: 'none' }}>
              <div className="review-item-icon" style={{ background: 'var(--color-primary-muted)', color: 'var(--color-primary)' }}>
                <TrendingUp size={14} />
              </div>
              <div>
                <div style={{ fontSize: '0.88rem', fontWeight: 500 }}>Consistent Study Routine</div>
                <div style={{ fontSize: '0.78rem', color: 'var(--color-text-muted)' }}>
                  You maintained study sessions on {new Set(weekSessions.filter(s => s.status === 'Completed').map(s => s.date)).size} out of 7 days
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Areas to Improve */}
        <div className="card">
          <div className="review-section">
            <h3 className="review-section-title">
              <AlertTriangle size={18} style={{ color: 'var(--color-warning)' }} /> Areas to Improve
            </h3>
            {struggleSubjects.map((s, i) => (
              <div className="review-item" key={i}>
                <div className="review-item-icon" style={{ background: 'var(--color-danger-muted)', color: 'var(--color-danger)' }}>
                  <TrendingDown size={14} />
                </div>
                <div>
                  <div style={{ fontSize: '0.88rem', fontWeight: 500 }}>{s.name}</div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--color-text-muted)' }}>
                    {s.missedCount} session{s.missedCount > 1 ? 's' : ''} missed or postponed
                  </div>
                </div>
              </div>
            ))}
            {lowProgressTopics.length > 0 && (
              <>
                <div style={{ fontSize: '0.82rem', fontWeight: 500, color: 'var(--color-text-secondary)', marginTop: 'var(--space-md)', marginBottom: 'var(--space-sm)' }}>
                  Low Progress Topics
                </div>
                {lowProgressTopics.map((t, i) => (
                  <div className="review-item" key={i}>
                    <div className="review-item-icon" style={{ background: 'var(--color-warning-muted)', color: 'var(--color-warning)' }}>
                      <Target size={14} />
                    </div>
                    <div>
                      <div style={{ fontSize: '0.85rem', fontWeight: 500 }}>{t.name}</div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--color-text-muted)' }}>
                        {getSubjectName(t.subjectId)} • {t.completionPercentage}% complete
                      </div>
                    </div>
                  </div>
                ))}
              </>
            )}
          </div>
        </div>
      </div>

      {/* Next Week's Goals */}
      <div className="card" style={{ marginTop: 'var(--space-xl)' }}>
        <div className="review-section">
          <h3 className="review-section-title">
            <Target size={18} style={{ color: 'var(--color-primary)' }} /> Next Week's Goals
          </h3>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: 'var(--space-md)' }}>
            <div style={{
              padding: 'var(--space-lg)',
              background: 'var(--color-bg-tertiary)',
              borderRadius: 'var(--radius-md)',
              border: '1px solid var(--color-border)',
              borderLeft: '3px solid var(--color-primary)',
            }}>
              <div style={{ fontSize: '0.88rem', fontWeight: 600, marginBottom: 4 }}>Complete 90% of Sessions</div>
              <div style={{ fontSize: '0.78rem', color: 'var(--color-text-muted)' }}>
                Aim to complete at least 90% of your planned study sessions next week
              </div>
            </div>
            <div style={{
              padding: 'var(--space-lg)',
              background: 'var(--color-bg-tertiary)',
              borderRadius: 'var(--radius-md)',
              border: '1px solid var(--color-border)',
              borderLeft: '3px solid var(--color-success)',
            }}>
              <div style={{ fontSize: '0.88rem', fontWeight: 600, marginBottom: 4 }}>Focus on Computer Networks</div>
              <div style={{ fontSize: '0.78rem', color: 'var(--color-text-muted)' }}>
                This subject has the lowest progress at 45%. Schedule extra practice sessions
              </div>
            </div>
            <div style={{
              padding: 'var(--space-lg)',
              background: 'var(--color-bg-tertiary)',
              borderRadius: 'var(--radius-md)',
              border: '1px solid var(--color-border)',
              borderLeft: '3px solid var(--color-warning)',
            }}>
              <div style={{ fontSize: '0.88rem', fontWeight: 600, marginBottom: 4 }}>Catch Up on Missed Topics</div>
              <div style={{ fontSize: '0.78rem', color: 'var(--color-text-muted)' }}>
                Reschedule missed sessions for Network Layer & Routing and CPU Scheduling
              </div>
            </div>
            <div style={{
              padding: 'var(--space-lg)',
              background: 'var(--color-bg-tertiary)',
              borderRadius: 'var(--radius-md)',
              border: '1px solid var(--color-border)',
              borderLeft: '3px solid var(--color-violet)',
            }}>
              <div style={{ fontSize: '0.88rem', fontWeight: 600, marginBottom: 4 }}>Start Revision Cycle</div>
              <div style={{ fontSize: '0.78rem', color: 'var(--color-text-muted)' }}>
                Begin revising completed topics in Data Structures to reinforce learning
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
