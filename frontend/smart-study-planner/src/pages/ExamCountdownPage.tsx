import { useState } from 'react';
import { Timer, BookOpen, Target, RotateCcw, Zap, ChevronDown, ChevronUp } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { daysRemaining, formatDate } from '../data/types';

export default function ExamCountdownPage() {
  const { exams, subjects, topics } = useApp();
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const getSubjectName = (id: string) => subjects.find(s => s.id === id)?.name || '';
  const getSubjectColor = (id: string) => subjects.find(s => s.id === id)?.color || '#6366f1';

  const getSubjectTopics = (subjectId: string) => topics.filter(t => t.subjectId === subjectId);

  const sortedExams = [...exams].sort((a, b) => a.date.localeCompare(b.date));

  const getUrgencyColor = (days: number) => {
    if (days <= 14) return 'var(--color-danger)';
    if (days <= 30) return 'var(--color-warning)';
    return 'var(--color-success)';
  };

  const getPriorityLabel = (days: number, completion: number) => {
    if (days <= 14 && completion < 60) return { text: 'Critical', class: 'badge-danger' };
    if (days <= 30 && completion < 50) return { text: 'High Priority', class: 'badge-warning' };
    if (completion >= 80) return { text: 'On Track', class: 'badge-success' };
    return { text: 'Moderate', class: 'badge-info' };
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Exam Countdown</h1>
          <p className="page-subtitle">Track your exam preparation progress</p>
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-lg)' }}>
        {sortedExams.map(exam => {
          const days = daysRemaining(exam.date);
          const subColor = getSubjectColor(exam.subjectId);
          const urgencyColor = getUrgencyColor(days);
          const priority = getPriorityLabel(days, exam.completionPercentage);
          const isExpanded = expandedId === exam.id;
          const allTopics = getSubjectTopics(exam.subjectId);

          return (
            <div key={exam.id}>
              <div
                className="exam-card"
                onClick={() => setExpandedId(isExpanded ? null : exam.id)}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-xl)', flexWrap: 'wrap' }}>
                  {/* Countdown */}
                  <div style={{ textAlign: 'center', minWidth: 80 }}>
                    <div className="exam-countdown-number" style={{ color: urgencyColor }}>{days}</div>
                    <div className="exam-countdown-label">Days Left</div>
                  </div>

                  {/* Divider */}
                  <div style={{ width: 3, height: 50, background: subColor, borderRadius: 2, flexShrink: 0 }} />

                  {/* Exam Info */}
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: '1.05rem', fontWeight: 600, marginBottom: 4 }}>{exam.name}</div>
                    <div style={{ fontSize: '0.82rem', color: 'var(--color-text-muted)', marginBottom: 8 }}>
                      {getSubjectName(exam.subjectId)} • {formatDate(exam.date, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}
                    </div>
                    <div style={{ display: 'flex', gap: 'var(--space-sm)', flexWrap: 'wrap' }}>
                      <span className={`badge ${priority.class}`}>{priority.text}</span>
                      <span className="badge badge-neutral">
                        <BookOpen size={12} /> {exam.remainingTopics} topics remaining
                      </span>
                    </div>
                  </div>

                  {/* Progress Circle */}
                  <div style={{ textAlign: 'center', minWidth: 80 }}>
                    <div style={{
                      width: 60, height: 60, borderRadius: '50%',
                      background: `conic-gradient(${subColor} ${exam.completionPercentage * 3.6}deg, var(--color-bg-tertiary) 0deg)`,
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      margin: '0 auto',
                    }}>
                      <div style={{
                        width: 48, height: 48, borderRadius: '50%',
                        background: 'var(--color-surface)',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        fontSize: '0.85rem', fontWeight: 700,
                      }}>
                        {exam.completionPercentage}%
                      </div>
                    </div>
                    <div style={{ fontSize: '0.72rem', color: 'var(--color-text-muted)', marginTop: 4 }}>Complete</div>
                  </div>

                  <div style={{ color: 'var(--color-text-muted)' }}>
                    {isExpanded ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
                  </div>
                </div>
              </div>

              {/* Expanded Detail */}
              {isExpanded && (
                <div className="exam-detail-panel">
                  <div className="exam-detail-grid">
                    <div className="exam-detail-stat">
                      <div style={{ color: 'var(--color-primary)' }}><Target size={20} /></div>
                      <div className="exam-detail-stat-value">{exam.completionPercentage}%</div>
                      <div className="exam-detail-stat-label">Study Progress</div>
                    </div>
                    <div className="exam-detail-stat">
                      <div style={{ color: 'var(--color-info)' }}><RotateCcw size={20} /></div>
                      <div className="exam-detail-stat-value">{exam.revisionProgress}%</div>
                      <div className="exam-detail-stat-label">Revision Progress</div>
                    </div>
                    <div className="exam-detail-stat">
                      <div style={{ color: 'var(--color-success)' }}><Zap size={20} /></div>
                      <div className="exam-detail-stat-value">{exam.practiceProgress}%</div>
                      <div className="exam-detail-stat-label">Practice Progress</div>
                    </div>
                    <div className="exam-detail-stat">
                      <div style={{ color: 'var(--color-warning)' }}><BookOpen size={20} /></div>
                      <div className="exam-detail-stat-value">{exam.remainingTopics}/{exam.totalTopics}</div>
                      <div className="exam-detail-stat-label">Topics Remaining</div>
                    </div>
                  </div>

                  {/* Topic List */}
                  <div style={{ marginTop: 'var(--space-xl)' }}>
                    <h4 style={{ fontSize: '0.92rem', fontWeight: 600, marginBottom: 'var(--space-md)' }}>
                      Topic Progress
                    </h4>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-sm)' }}>
                      {allTopics.map(topic => (
                        <div key={topic.id} style={{
                          display: 'flex', alignItems: 'center', gap: 'var(--space-md)',
                          padding: 'var(--space-md)', background: 'var(--color-surface)',
                          borderRadius: 'var(--radius-md)', border: '1px solid var(--color-border)',
                        }}>
                          <div style={{ flex: 1 }}>
                            <div style={{ fontSize: '0.85rem', fontWeight: 500 }}>{topic.name}</div>
                            <div style={{ fontSize: '0.72rem', color: 'var(--color-text-muted)' }}>
                              {topic.difficulty} • {topic.estimatedHours}h estimated
                            </div>
                          </div>
                          <div style={{ width: 120 }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.72rem', marginBottom: 4 }}>
                              <span style={{ color: 'var(--color-text-muted)' }}>Progress</span>
                              <span style={{ fontWeight: 600 }}>{topic.completionPercentage}%</span>
                            </div>
                            <div className="progress-bar">
                              <div className={`progress-fill ${topic.completionPercentage >= 80 ? 'success' : topic.completionPercentage >= 40 ? '' : 'warning'}`}
                                style={{ width: `${topic.completionPercentage}%` }} />
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          );
        })}
        {sortedExams.length === 0 && (
          <div className="empty-state">
            <Timer size={48} />
            <h3>No upcoming exams</h3>
            <p>Add a subject with its exam date to start the countdown</p>
          </div>
        )}
      </div>
    </div>
  );
}
