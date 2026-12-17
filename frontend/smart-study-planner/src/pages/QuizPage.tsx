import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Brain, CheckCircle, CircleHelp, ClipboardCheck } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { tasksApi, type TaskQuiz, type QuizSubmission } from '../api/study';

export default function QuizPage() {
  const { tasks, subjects, showToast, refreshTasks } = useApp();
  const [searchParams, setSearchParams] = useSearchParams();
  const [selectedTaskId, setSelectedTaskId] = useState(searchParams.get('task') || '');
  const [quiz, setQuiz] = useState<TaskQuiz | null>(null);
  const [loading, setLoading] = useState(false);
  const [takingQuiz, setTakingQuiz] = useState(false);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [result, setResult] = useState<QuizSubmission | null>(null);

  const selectedTask = useMemo(() => tasks.find(task => task.id === selectedTaskId), [tasks, selectedTaskId]);

  useEffect(() => {
    if (!selectedTaskId && tasks.length) setSelectedTaskId(tasks[0].id);
  }, [tasks, selectedTaskId]);

  useEffect(() => {
    if (!selectedTaskId) { setQuiz(null); return; }
    let active = true;
    setLoading(true);
    setResult(null);
    setTakingQuiz(false);
    tasksApi.getQuiz(selectedTaskId)
      .then(data => { if (active) setQuiz(data); })
      .catch(error => showToast(error instanceof Error ? error.message : 'Could not load quiz.', 'error'))
      .finally(() => { if (active) setLoading(false); });
    setSearchParams({ task: selectedTaskId }, { replace: true });
    return () => { active = false; };
  }, [selectedTaskId, setSearchParams, showToast]);

  const refreshQuiz = async () => {
    if (!selectedTaskId) return;
    setQuiz(await tasksApi.getQuiz(selectedTaskId));
  };

  const startQuiz = () => {
    setAnswers({});
    setResult(null);
    setTakingQuiz(true);
  };

  const submitQuiz = async () => {
    if (!quiz || !selectedTaskId) return;
    if (Object.keys(answers).length !== quiz.questions.length) {
      showToast('Please answer every question before submitting.', 'error');
      return;
    }
    try {
      const submitted = await tasksApi.submitQuiz(selectedTaskId, quiz.questions.map(question => ({
        questionId: question.id, selectedIndex: answers[question.id],
      })));
      setResult(submitted);
      setTakingQuiz(false);
      await Promise.all([refreshQuiz(), refreshTasks()]);
      showToast('Quiz submitted. Your task is marked completed.');
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Could not submit quiz.', 'error');
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Quiz Module</h1>
          <p className="page-subtitle">A topic-based quiz is created automatically for every new task.</p>
        </div>
      </div>

      <div className="card" style={{ marginBottom: 20, padding: 14, display: 'flex', gap: 10, alignItems: 'center' }}>
        <Brain size={20} style={{ color: 'var(--color-primary)', flexShrink: 0 }} />
        <div style={{ fontSize: 13, color: 'var(--color-text-secondary)' }}>
          Each task gets 5 MCQs generated from its task topic and subject. You have 2 attempts. Submitting your first attempt marks the task completed, but you can still use your second attempt to improve your score.
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(230px, 0.8fr) minmax(0, 1.7fr)', gap: 18 }}>
        <section className="card" style={{ padding: 18 }}>
          <h3 style={{ marginTop: 0, marginBottom: 14 }}>Your Tasks</h3>
          {tasks.length === 0 ? (
            <div className="empty-state"><ClipboardCheck size={36} /><p>Add a task first to generate its quiz automatically.</p></div>
          ) : tasks.map(task => {
            const subject = subjects.find(item => item.id === task.subjectId);
            const active = task.id === selectedTaskId;
            return (
              <button key={task.id} type="button" onClick={() => setSelectedTaskId(task.id)} className="btn"
                style={{ width: '100%', textAlign: 'left', justifyContent: 'space-between', marginBottom: 8, padding: '12px 10px',
                  background: active ? 'var(--color-primary-light, rgba(99,102,241,.10))' : 'var(--color-bg-secondary)',
                  border: active ? '1px solid var(--color-primary)' : '1px solid var(--color-border)', color: 'var(--color-text-primary)' }}>
                <span style={{ minWidth: 0 }}>
                  <strong style={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis' }}>{task.title}</strong>
                  <small style={{ color: 'var(--color-text-secondary)' }}>{subject?.name || 'Subject'}</small>
                </span>
                <span className={`badge ${task.status === 'Completed' ? 'badge-success' : 'badge-warning'}`}>{task.status}</span>
              </button>
            );
          })}
        </section>

        <section className="card" style={{ padding: 20 }}>
          {!selectedTask ? (
            <div className="empty-state"><CircleHelp size={42} /><h3>Select a task</h3><p>Choose a task to view its automatically generated quiz.</p></div>
          ) : loading ? <div className="loading-text">Loading quiz...</div> : quiz ? (
            <>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' }}>
                <div>
                  <h2 style={{ margin: '0 0 5px', fontSize: 20 }}>{quiz.taskTitle}</h2>
                  <p style={{ margin: 0, color: 'var(--color-text-secondary)', fontSize: 13 }}>{quiz.subjectName}</p>
                </div>
                <span className={`badge ${quiz.attemptsUsed > 0 ? 'badge-success' : 'badge-warning'}`}>
                  {quiz.attemptsUsed}/{quiz.maxAttempts} Attempts Used
                </span>
              </div>

              {quiz.attemptsUsed > 0 && (
                <div style={{ marginTop: 18, padding: 16, borderRadius: 10, background: 'var(--color-bg-secondary)' }}>
                  <CheckCircle size={25} style={{ color: 'var(--color-success)' }} />
                  <p style={{ margin: '6px 0 0', color: 'var(--color-text-secondary)' }}>
                    Latest score: <strong>{quiz.latestScore}/{quiz.latestTotal}</strong>. {quiz.attemptsUsed < quiz.maxAttempts ? 'You can take one more attempt.' : 'Both attempts are used.'}
                  </p>
                </div>
              )}

              {!takingQuiz ? (
                <>
                  <h3 style={{ marginTop: 22, marginBottom: 10 }}>Quiz questions ({quiz.questions.length})</h3>
                  {quiz.questions.map((question, index) => (
                    <div key={question.id} style={{ padding: '12px 0', borderBottom: '1px solid var(--color-border)' }}>
                      <strong>{index + 1}. {question.prompt}</strong>
                      <small style={{ display: 'block', marginTop: 5, color: 'var(--color-text-secondary)' }}>{question.options.length} answer options</small>
                    </div>
                  ))}
                  {quiz.attemptsUsed < quiz.maxAttempts && (
                    <button className="btn btn-primary" style={{ marginTop: 18 }} onClick={startQuiz}>
                      <Brain size={16} /> {quiz.attemptsUsed === 0 ? 'Start Quiz' : 'Retake Quiz'}
                    </button>
                  )}
                </>
              ) : (
                <div style={{ marginTop: 20 }}>
                  <h3>Attempt {quiz.attemptsUsed + 1} of {quiz.maxAttempts}</h3>
                  {quiz.questions.map((question, index) => (
                    <div key={question.id} style={{ padding: '14px 0', borderBottom: '1px solid var(--color-border)' }}>
                      <strong>{index + 1}. {question.prompt}</strong>
                      <div style={{ display: 'grid', gap: 8, marginTop: 10 }}>
                        {question.options.map((option, optionIndex) => (
                          <label key={optionIndex} style={{ display: 'flex', alignItems: 'center', gap: 9, padding: 10,
                            border: '1px solid var(--color-border)', borderRadius: 8, cursor: 'pointer' }}>
                            <input type="radio" name={`answer-${question.id}`} checked={answers[question.id] === optionIndex}
                              onChange={() => setAnswers(value => ({ ...value, [question.id]: optionIndex }))} />
                            {option}
                          </label>
                        ))}
                      </div>
                    </div>
                  ))}
                  <div style={{ display: 'flex', gap: 10, marginTop: 18 }}>
                    <button className="btn btn-secondary" onClick={() => setTakingQuiz(false)}>Back</button>
                    <button className="btn btn-primary" onClick={submitQuiz}>Submit Quiz</button>
                  </div>
                </div>
              )}

              {result && (
                <div style={{ marginTop: 20 }}>
                  <h3>Attempt Result: {result.score}/{result.total}</h3>
                  {result.results.map((item, index) => {
                    const question = quiz.questions.find(q => q.id === item.questionId);
                    return <div key={item.questionId} style={{ padding: 12, marginTop: 8, borderRadius: 8, background: 'var(--color-bg-secondary)' }}>
                      <strong>{index + 1}. {question?.prompt}</strong>
                      <p style={{ margin: '5px 0', color: item.isCorrect ? 'var(--color-success)' : 'var(--color-danger)' }}>
                        {item.isCorrect ? 'Correct' : `Incorrect. Correct answer: ${question?.options[item.correctIndex]}`}
                      </p>
                      {item.explanation && <small>{item.explanation}</small>}
                    </div>;
                  })}
                </div>
              )}
            </>
          ) : null}
        </section>
      </div>
    </div>
  );
}
