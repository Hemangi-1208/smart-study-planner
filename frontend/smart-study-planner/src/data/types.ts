// ============================================================
// Data types - Smart Study Planner (same shape as the backend API)
// ============================================================

export interface Subject {
  id: string;
  name: string;
  examDate: string;
  weightage: number;
  targetScore: number;
  completionPercentage: number; // calculated by the backend from topic progress
  color: string;
}

export interface Topic {
  id: string;
  subjectId: string;
  name: string;
  difficulty: 'Easy' | 'Medium' | 'Hard';
  estimatedHours: number;
  completionPercentage: number;
}

export interface Task {
  id: string;
  title: string;
  subjectId: string;
  dueDate: string;
  estimatedHours: number;
  priority: 'Low' | 'Medium' | 'High' | 'Urgent';
  status: 'Pending' | 'In Progress' | 'Completed' | 'Missed' | 'Postponed';
}

export interface StudySession {
  id: string;
  subjectId: string;
  topicId: string | null; // assignment sessions have no topic
  date: string;
  startTime: string;
  endTime: string;
  type: 'Learning' | 'Practice' | 'Revision' | 'Assignment' | 'Catch-up';
  status: 'Upcoming' | 'Completed' | 'Missed' | 'Postponed';
  priority: 'Low' | 'Medium' | 'High' | 'Urgent';
  locked: boolean;
}

// One exam per subject (its exam date); all numbers are calculated by the backend
export interface Exam {
  id: string;
  subjectId: string;
  name: string;
  date: string;
  completionPercentage: number;
  remainingTopics: number;
  totalTopics: number;
  revisionProgress: number;
  practiceProgress: number;
}

export interface Notification {
  id: string;
  type: 'morning' | 'reminder' | 'missed' | 'review' | 'deadline';
  title: string;
  message: string;
  time: string;
  read: boolean;
}

export interface Commitment {
  id: string;
  type: 'Class' | 'Work' | 'Meal' | 'Sleep' | 'Exercise' | 'Other';
  title: string;
  day: string;
  startTime: string;
  endTime: string;
}

export interface StudentProfile {
  name: string;
  email: string;
  educationLevel: string;
  timezone: string;
  preferredStudyHours: number;
  highEnergyPeriod: string;
  focusDuration: number;
  breakDuration: number;
  availability: {
    [day: string]: { available: boolean; startTime: string; endTime: string };
  };
}

export const emptyProfile: StudentProfile = {
  name: '',
  email: '',
  educationLevel: '',
  timezone: '',
  preferredStudyHours: 4,
  highEnergyPeriod: 'Morning (8 AM - 12 PM)',
  focusDuration: 50,
  breakDuration: 10,
  availability: {},
};

// ---------- Date helpers ----------
// Dates are "YYYY-MM-DD" strings in the student's local time. Avoid `new Date("YYYY-MM-DD")`:
// it parses as UTC midnight, which is the previous day in timezones behind UTC.

export function toDateStr(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function todayStr(): string {
  return toDateStr(new Date());
}

export function parseDate(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(dateStr: string, n: number): string {
  const d = parseDate(dateStr);
  d.setDate(d.getDate() + n);
  return toDateStr(d);
}

/** Monday of the week containing dateStr */
export function weekStartStr(dateStr: string): string {
  const day = parseDate(dateStr).getDay(); // 0 = Sunday
  return addDays(dateStr, day === 0 ? -6 : 1 - day);
}

export function formatDate(dateStr: string, options: Intl.DateTimeFormatOptions): string {
  return parseDate(dateStr).toLocaleDateString('en-US', options);
}

export function daysRemaining(dateStr: string): number {
  const diff = parseDate(dateStr).getTime() - parseDate(todayStr()).getTime();
  return Math.max(0, Math.round(diff / (1000 * 60 * 60 * 24)));
}

/** Length of a study session in minutes */
export function sessionMinutes(s: Pick<StudySession, 'startTime' | 'endTime'>): number {
  const toMin = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
  return Math.max(0, toMin(s.endTime) - toMin(s.startTime));
}

export function totalHours(sessions: StudySession[]): number {
  return Math.round(sessions.reduce((sum, s) => sum + sessionMinutes(s), 0) / 60 * 10) / 10;
}
