import { apiFetch } from './client';
import type {
  Subject, Topic, Task, StudySession, Exam, Notification, Commitment, StudentProfile,
} from '../data/types';

const json = (method: string, body?: unknown): RequestInit => ({
  method,
  body: body === undefined ? undefined : JSON.stringify(body),
});

/* Generic CRUD for a collection like /subjects */
function crud<T extends { id: string }, In>(path: string) {
  return {
    list: () => apiFetch<T[]>(path),
    create: (data: In) => apiFetch<T>(path, json('POST', data)),
    update: (id: string, data: In) => apiFetch<T>(`${path}/${id}`, json('PUT', data)),
    remove: (id: string) => apiFetch<void>(`${path}/${id}`, json('DELETE')),
  };
}

/** created = new sessions; message explains what to add when nothing could be scheduled */
export interface GenerateResult {
  created: number;
  message: string;
  sessions: StudySession[];
}

export type SubjectInput = Pick<Subject, 'name' | 'examDate' | 'weightage' | 'targetScore'>;
export type TopicInput = Omit<Topic, 'id'>;
export type TaskInput = Omit<Task, 'id'>;
export type CommitmentInput = Omit<Commitment, 'id'>;

export interface TaskQuiz {
  taskId: string;
  taskTitle: string;
  subjectName: string;
  questions: { id: string; prompt: string; options: string[] }[];
  attempted: boolean;
  attemptsUsed: number;
  maxAttempts: number;
  latestScore: number | null;
  latestTotal: number | null;
}

export interface QuizSubmission {
  score: number;
  total: number;
  results: {
    questionId: string;
    selectedIndex: number;
    correctIndex: number;
    isCorrect: boolean;
    explanation: string;
  }[];
}

export const subjectsApi = crud<Subject, SubjectInput>('/subjects');
export const topicsApi = crud<Topic, TopicInput>('/topics');
export const tasksApi = {
  ...crud<Task, TaskInput>('/tasks'),
  getQuiz: (taskId: string) => apiFetch<TaskQuiz>(`/tasks/${taskId}/quiz`),
  addQuizQuestion: (taskId: string, data: {
    prompt: string; options: string[]; correctIndex: number; explanation: string;
  }) => apiFetch<{ id: string; prompt: string; options: string[] }>(
    `/tasks/${taskId}/quiz/questions`, json('POST', data),
  ),
  deleteQuizQuestion: (taskId: string, questionId: string) =>
    apiFetch<void>(`/tasks/${taskId}/quiz/questions/${questionId}`, json('DELETE')),
  submitQuiz: (taskId: string, answers: { questionId: string; selectedIndex: number }[]) =>
    apiFetch<QuizSubmission>(`/tasks/${taskId}/quiz/submit`, json('POST', { answers })),
};
export const commitmentsApi = crud<Commitment, CommitmentInput>('/commitments');

export const sessionsApi = {
  list: () => apiFetch<StudySession[]>('/sessions'),
  update: (id: string, changes: Partial<Omit<StudySession, 'id'>>) =>
    apiFetch<StudySession>(`/sessions/${id}`, json('PATCH', changes)),
  remove: (id: string) => apiFetch<void>(`/sessions/${id}`, json('DELETE')),
  generate: () => apiFetch<GenerateResult>('/sessions/generate', json('POST')),
};

export const examsApi = {
  list: () => apiFetch<Exam[]>('/exams'),
};

export const notificationsApi = {
  list: () => apiFetch<Notification[]>('/notifications'),
  markRead: (id: string) => apiFetch<Notification>(`/notifications/${id}/read`, json('POST')),
  markAllRead: () => apiFetch<void>('/notifications/read-all', json('POST')),
  remove: (id: string) => apiFetch<void>(`/notifications/${id}`, json('DELETE')),
};

export const profileApi = {
  get: () => apiFetch<StudentProfile>('/profile'),
  update: (p: StudentProfile) => apiFetch<StudentProfile>('/profile', json('PUT', p)),
};
