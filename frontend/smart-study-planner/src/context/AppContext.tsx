import { createContext, useContext, useState, useCallback, useEffect, type ReactNode } from 'react';
import type {
  Subject, Topic, Task, StudySession, Exam, Notification, Commitment, StudentProfile,
} from '../data/types';
import { emptyProfile } from '../data/types';
import {
  fetchMe, updateAccountRequest, deleteAccountRequest, type AccountChanges, type AuthResponse, type User,
} from '../api/auth';
import { ApiError, clearToken, getToken, saveToken } from '../api/client';
import {
  subjectsApi, topicsApi, tasksApi, sessionsApi, examsApi, commitmentsApi, notificationsApi, profileApi,
  type SubjectInput, type TopicInput, type TaskInput, type CommitmentInput,
} from '../api/study';

/* ============================================================
   Toast Type
   ============================================================ */
export interface Toast {
  id: string;
  message: string;
  type: 'success' | 'error' | 'info';
}

/* ============================================================
   Context Shape
   ============================================================ */
interface AppContextType {
  /* Auth */
  user: User | null;
  authLoading: boolean;
  dataLoading: boolean;
  signIn: (res: AuthResponse, remember: boolean) => void;
  signOut: () => void;
  /** Change name/email/password. Throws ApiError so the form can show the message. */
  updateAccount: (changes: AccountChanges) => Promise<void>;
  /** Permanently delete the account and sign out. Throws ApiError (e.g. wrong password). */
  deleteAccount: (password: string) => Promise<void>;

  /* Data */
  subjects: Subject[];
  topics: Topic[];
  tasks: Task[];
  sessions: StudySession[];
  exams: Exam[];
  notifications: Notification[];
  commitments: Commitment[];
  profile: StudentProfile;
  toasts: Toast[];

  /* Subject CRUD */
  addSubject: (s: SubjectInput) => Promise<void>;
  updateSubject: (s: Subject) => Promise<void>;
  deleteSubject: (id: string) => Promise<void>;

  /* Topic CRUD */
  addTopic: (t: TopicInput) => Promise<void>;
  updateTopic: (t: Topic) => Promise<void>;
  deleteTopic: (id: string) => Promise<void>;

  /* Task CRUD */
  addTask: (t: TaskInput) => Promise<void>;
  updateTask: (t: Task) => Promise<void>;
  deleteTask: (id: string) => Promise<void>;
  refreshTasks: () => Promise<void>;

  /* Session ops */
  updateSession: (s: StudySession) => Promise<void>;
  markSessionComplete: (id: string) => Promise<void>;
  markSessionMissed: (id: string) => Promise<void>;
  postponeSession: (id: string) => Promise<void>;
  toggleSessionLock: (id: string) => Promise<void>;
  deleteSession: (id: string) => Promise<void>;
  regenerateTimetable: () => Promise<void>;

  /* Commitment CRUD */
  addCommitment: (c: CommitmentInput) => Promise<void>;
  updateCommitment: (c: Commitment) => Promise<void>;
  deleteCommitment: (id: string) => Promise<void>;

  /* Notification ops */
  markNotificationRead: (id: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  deleteNotification: (id: string) => Promise<void>;

  /* Profile */
  updateProfile: (p: StudentProfile) => Promise<void>;

  /* Toast */
  showToast: (message: string, type?: 'success' | 'error' | 'info') => void;
  removeToast: (id: string) => void;
}

const AppContext = createContext<AppContextType | null>(null);

export function useApp(): AppContextType {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}

const without = <T extends { id: string }>(id: string) => (list: T[]) => list.filter(x => x.id !== id);
const replaced = <T extends { id: string }>(item: T) => (list: T[]) => list.map(x => x.id === item.id ? item : x);

let toastCounter = 0;

/* ============================================================
   Provider
   ============================================================ */
export function AppProvider({ children }: { children: ReactNode }) {
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [topics, setTopics] = useState<Topic[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [sessions, setSessions] = useState<StudySession[]>([]);
  const [exams, setExams] = useState<Exam[]>([]);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [commitments, setCommitments] = useState<Commitment[]>([]);
  const [profile, setProfile] = useState<StudentProfile>(emptyProfile);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(() => getToken() !== null);
  const [dataLoading, setDataLoading] = useState(false);

  // Toast
  const showToast = useCallback((message: string, type: 'success' | 'error' | 'info' = 'success') => {
    const id = `toast-${++toastCounter}`;
    setToasts(prev => [...prev, { id, message, type }]);
    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 3500);
  }, []);

  const removeToast = useCallback((id: string) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  }, []);

  // Auth
  const signOut = useCallback(() => {
    clearToken();
    setUser(null);
    setSubjects([]); setTopics([]); setTasks([]); setSessions([]); setExams([]);
    setNotifications([]); setCommitments([]); setProfile(emptyProfile);
  }, []);

  /** Run an API call; show a toast on success, or the server's error message on failure. */
  const run = useCallback(async (action: () => Promise<unknown>, success?: string, successType: Toast['type'] = 'success') => {
    try {
      await action();
      if (success) showToast(success, successType);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        signOut();
        showToast('Your session has expired. Please sign in again.', 'error');
      } else {
        showToast(err instanceof Error ? err.message : 'Something went wrong', 'error');
      }
    }
  }, [showToast, signOut]);

  // Subject completion and exam progress are calculated by the backend from topics and sessions
  const refreshProgress = useCallback(async () => {
    const [s, e] = await Promise.all([subjectsApi.list(), examsApi.list()]);
    setSubjects(s);
    setExams(e);
  }, []);

  const refreshNotifications = useCallback(async () => {
    setNotifications(await notificationsApi.list());
  }, []);

  const loadAll = useCallback(async () => {
    // Load each collection independently. If an unrelated endpoint fails (for example,
    // notifications), the student's subjects/timetable must still be restored after refresh.
    const results = await Promise.allSettled([
      subjectsApi.list(), topicsApi.list(), tasksApi.list(), sessionsApi.list(), examsApi.list(),
      notificationsApi.list(), commitmentsApi.list(), profileApi.get(),
    ]);

    const [s, t, tk, ses, e, n, c, p] = results;
    if (s.status === 'fulfilled') setSubjects(s.value);
    if (t.status === 'fulfilled') setTopics(t.value);
    if (tk.status === 'fulfilled') setTasks(tk.value);
    if (ses.status === 'fulfilled') setSessions(ses.value);
    if (e.status === 'fulfilled') setExams(e.value);
    if (n.status === 'fulfilled') setNotifications(n.value);
    if (c.status === 'fulfilled') setCommitments(c.value);
    if (p.status === 'fulfilled') setProfile(p.value);

    const rejected = results.filter((r): r is PromiseRejectedResult => r.status === 'rejected');
    const authFailure = rejected.find(r => r.reason instanceof ApiError && r.reason.status === 401);
    if (authFailure) throw authFailure.reason;

    if (rejected.length > 0) throw rejected[0].reason;
  }, []);

  const startSession = useCallback(async (u: User) => {
    setUser(u);
    setDataLoading(true);
    try {
      await loadAll();
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        clearToken();
        setUser(null);
        showToast('Your session has expired. Please sign in again.', 'error');
      } else {
        showToast(err instanceof Error ? err.message : 'Could not load your saved study data.', 'error');
      }
    } finally {
      setDataLoading(false);
    }
  }, [loadAll, showToast]);

  const signIn = useCallback((res: AuthResponse, remember: boolean) => {
    saveToken(res.access_token, remember);
    void startSession(res.user);
  }, [startSession]);

  // Restore the session from a saved token on page load
  useEffect(() => {
    if (!getToken()) return;
    fetchMe()
      .then(startSession)
      .catch(() => clearToken())
      .finally(() => setAuthLoading(false));
  }, [startSession]);

  // Subjects
  const addSubject = useCallback((s: SubjectInput) => run(async () => {
    const created = await subjectsApi.create(s);
    setSubjects(prev => [...prev, created]);
    setExams(await examsApi.list());
  }, `"${s.name}" added successfully`), [run]);

  const updateSubject = useCallback((s: Subject) => run(async () => {
    const { name, examDate, weightage, targetScore } = s;
    setSubjects(replaced(await subjectsApi.update(s.id, { name, examDate, weightage, targetScore })));
    setExams(await examsApi.list());
  }, 'Subject updated'), [run]);

  // Deleting a subject also deletes its topics, tasks and sessions on the server
  const deleteSubject = useCallback((id: string) => run(async () => {
    await subjectsApi.remove(id);
    setSubjects(without(id));
    setTopics(prev => prev.filter(t => t.subjectId !== id));
    setTasks(prev => prev.filter(t => t.subjectId !== id));
    setSessions(prev => prev.filter(s => s.subjectId !== id));
    setExams(prev => prev.filter(e => e.subjectId !== id));
  }, 'Subject deleted'), [run]);

  // Topics
  const addTopic = useCallback((t: TopicInput) => run(async () => {
    const created = await topicsApi.create(t);
    setTopics(prev => [...prev, created]);
    await refreshProgress();
  }, 'Topic added successfully'), [run, refreshProgress]);

  const updateTopic = useCallback((t: Topic) => run(async () => {
    const { id, ...data } = t;
    setTopics(replaced(await topicsApi.update(id, data)));
    await refreshProgress();
  }, 'Topic updated'), [run, refreshProgress]);

  const deleteTopic = useCallback((id: string) => run(async () => {
    await topicsApi.remove(id);
    setTopics(without(id));
    setSessions(prev => prev.map(s => s.topicId === id ? { ...s, topicId: null } : s));
    await refreshProgress();
  }, 'Topic deleted'), [run, refreshProgress]);

  // Tasks
  const addTask = useCallback((t: TaskInput) => run(async () => {
    const created = await tasksApi.create(t);
    setTasks(prev => [...prev, created]);
  }, 'Task added successfully'), [run]);

  const updateTask = useCallback((t: Task) => run(async () => {
    const { id, ...data } = t;
    setTasks(replaced(await tasksApi.update(id, data)));
  }, 'Task updated'), [run]);

  const deleteTask = useCallback((id: string) => run(async () => {
    await tasksApi.remove(id);
    setTasks(without(id));
  }, 'Task deleted'), [run]);

  const refreshTasks = useCallback(async () => {
    setTasks(await tasksApi.list());
  }, []);

  // Sessions
  const patchSession = useCallback(async (id: string, changes: Partial<StudySession>) => {
    setSessions(replaced(await sessionsApi.update(id, changes)));
  }, []);

  const updateSession = useCallback((s: StudySession) => run(async () => {
    const { subjectId, topicId, startTime, endTime, type, priority } = s;
    await patchSession(s.id, { subjectId, topicId, startTime, endTime, type, priority });
    await refreshProgress();
  }, 'Session updated'), [run, patchSession, refreshProgress]);

  const setSessionStatus = useCallback((id: string, status: StudySession['status'], message: string, type: Toast['type']) =>
    run(async () => {
      await patchSession(id, { status });
      await refreshProgress();
    }, message, type), [run, patchSession, refreshProgress]);

  const markSessionComplete = useCallback((id: string) =>
    setSessionStatus(id, 'Completed', 'Session marked as completed', 'success'), [setSessionStatus]);

  const markSessionMissed = useCallback((id: string) =>
    setSessionStatus(id, 'Missed', 'Session marked as missed', 'info'), [setSessionStatus]);

  const postponeSession = useCallback((id: string) =>
    setSessionStatus(id, 'Postponed', 'Session postponed', 'success'), [setSessionStatus]);

  const toggleSessionLock = useCallback((id: string) => run(async () => {
    const session = sessions.find(s => s.id === id);
    if (session) await patchSession(id, { locked: !session.locked });
  }), [run, patchSession, sessions]);

  const deleteSession = useCallback((id: string) => run(async () => {
    await sessionsApi.remove(id);
    setSessions(without(id));
    await refreshProgress();
  }, 'Session deleted'), [run, refreshProgress]);

  const regenerateTimetable = useCallback(() => run(async () => {
    const result = await sessionsApi.generate();
    setSessions(result.sessions);
    // Say what happened: how many sessions were planned, or what to add if none could be
    showToast(result.message, result.created > 0 ? 'success' : 'info');
    await Promise.all([refreshProgress(), refreshNotifications()]);
  }), [run, showToast, refreshProgress, refreshNotifications]);

  // Commitments
  const addCommitment = useCallback((c: CommitmentInput) => run(async () => {
    const created = await commitmentsApi.create(c);
    setCommitments(prev => [...prev, created]);
  }, 'Commitment added'), [run]);

  const updateCommitment = useCallback((c: Commitment) => run(async () => {
    const { id, ...data } = c;
    setCommitments(replaced(await commitmentsApi.update(id, data)));
  }, 'Commitment updated'), [run]);

  const deleteCommitment = useCallback((id: string) => run(async () => {
    await commitmentsApi.remove(id);
    setCommitments(without(id));
  }, 'Commitment deleted'), [run]);

  // Notifications
  const markNotificationRead = useCallback((id: string) => run(async () => {
    setNotifications(replaced(await notificationsApi.markRead(id)));
  }), [run]);

  const markAllNotificationsRead = useCallback(() => run(async () => {
    await notificationsApi.markAllRead();
    setNotifications(prev => prev.map(x => ({ ...x, read: true })));
  }, 'All notifications marked as read'), [run]);

  const deleteNotification = useCallback((id: string) => run(async () => {
    await notificationsApi.remove(id);
    setNotifications(without(id));
  }), [run]);

  // Account
  const updateAccount = useCallback(async (changes: AccountChanges) => {
    const updated = await updateAccountRequest(changes);
    setUser(updated);
    setProfile(prev => ({ ...prev, name: updated.full_name, email: updated.email }));
  }, []);

  const deleteAccount = useCallback(async (password: string) => {
    await deleteAccountRequest(password);
    signOut();
  }, [signOut]);

  // Profile
  const updateProfile = useCallback((p: StudentProfile) => run(async () => {
    const saved = await profileApi.update(p);
    setProfile(saved);
    setUser(prev => prev && { ...prev, full_name: saved.name, email: saved.email });
  }, 'Profile updated successfully'), [run]);

  const value: AppContextType = {
    user, authLoading, dataLoading, signIn, signOut, updateAccount, deleteAccount,
    subjects, topics, tasks, sessions, exams, notifications, commitments, profile, toasts,
    addSubject, updateSubject, deleteSubject,
    addTopic, updateTopic, deleteTopic,
    addTask, updateTask, deleteTask, refreshTasks,
    updateSession, markSessionComplete, markSessionMissed, postponeSession,
    toggleSessionLock, deleteSession, regenerateTimetable,
    addCommitment, updateCommitment, deleteCommitment,
    markNotificationRead, markAllNotificationsRead, deleteNotification,
    updateProfile,
    showToast, removeToast,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}
