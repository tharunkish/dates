import type { ActiveSession, StudySession, SubjectKey } from '../types';
import { SUBJECT_ORDER } from './examUtils';

const VALID_SUBJECTS = new Set<string>(SUBJECT_ORDER);

function isFiniteNumber(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v);
}

export function sanitizeSessions(raw: unknown): StudySession[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: StudySession[] = [];

  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') continue;
    const s = entry as Record<string, unknown>;

    const id = typeof s.id === 'string' ? s.id : '';
    const chapterKey = typeof s.chapterKey === 'string' ? s.chapterKey : '';
    const chapterName = typeof s.chapterName === 'string' ? s.chapterName : '';
    const subject = typeof s.subject === 'string' ? s.subject : '';
    const startedAt = s.startedAt;
    const endedAt = s.endedAt;
    const seconds = s.seconds;
    const questions = s.questions;

    if (!id || !chapterKey || !chapterName) continue;
    if (!VALID_SUBJECTS.has(subject)) continue;
    if (!isFiniteNumber(startedAt) || !isFiniteNumber(endedAt)) continue;
    if (!isFiniteNumber(seconds) || !isFiniteNumber(questions)) continue;

    if (seen.has(id)) continue;
    seen.add(id);

    const examId = typeof s.examId === 'string' && s.examId ? s.examId : undefined;

    out.push({
      id,
      chapterKey,
      chapterName,
      subject: subject as SubjectKey,
      startedAt,
      endedAt,
      seconds: Math.max(0, Math.floor(seconds)),
      questions: Math.max(0, Math.floor(questions)),
      ...(examId ? { examId } : {}),
    });
  }

  return out;
}

export function getActiveElapsedSeconds(active: ActiveSession, nowMs: number = Date.now()): number {
  const effectiveNow = active.pausedAt !== undefined ? Math.min(nowMs, active.pausedAt) : nowMs;
  const pausedMs = Math.max(0, active.pausedMs ?? 0);
  return Math.max(0, Math.floor((effectiveNow - active.startedAt - pausedMs) / 1000));
}

export function mergeSessions(local: StudySession[], remote: StudySession[]): StudySession[] {
  const byId = new Map<string, StudySession>();
  for (const s of local) byId.set(s.id, s);
  for (const s of remote) byId.set(s.id, s);

  const merged = [...byId.values()];
  merged.sort((a, b) => b.endedAt - a.endedAt || b.startedAt - a.startedAt);
  return merged;
}

export function formatDuration(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds || 0));
  if (total < 60) return `${total}s`;
  const minutes = Math.floor(total / 60);
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  const remMinutes = minutes % 60;
  return `${hours}h ${String(remMinutes).padStart(2, '0')}m`;
}

export interface SessionStats {
  todaySeconds: number;
  todayQuestions: number;
  todaySessions: number;
  weekSeconds: number;
  weekQuestions: number;
  weekSessions: number;
  streakDays: number;
  bySubject: Array<{ subject: SubjectKey; seconds: number; questions: number }>;
  recent: StudySession[];
}

function startOfDay(d: Date): number {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}

function dayKey(ts: number): string {
  const d = new Date(ts);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function getSessionStats(sessions: StudySession[], now: Date = new Date()): SessionStats {
  const todayStart = startOfDay(now);
  const weekStart = todayStart - 6 * 24 * 60 * 60 * 1000;

  let todaySeconds = 0;
  let todayQuestions = 0;
  let todaySessions = 0;
  let weekSeconds = 0;
  let weekQuestions = 0;
  let weekSessions = 0;

  const bySubjectMap = new Map<SubjectKey, { seconds: number; questions: number }>(
    SUBJECT_ORDER.map((s) => [s, { seconds: 0, questions: 0 }])
  );

  const daysWithSessions = new Set<string>();

  for (const s of sessions) {
    daysWithSessions.add(dayKey(s.startedAt));
    // Attribute duration to the day the session started (endedAt normally same day).
    const isToday = s.startedAt >= todayStart && s.startedAt < todayStart + 24 * 60 * 60 * 1000;
    // Also treat sessions that ended today but started yesterday evening as today-inclusive?
    // Keep it simple: use startedAt for day bucketing, consistent with streak.
    if (isToday) {
      todaySeconds += s.seconds;
      todayQuestions += s.questions;
      todaySessions += 1;
    }
    if (s.startedAt >= weekStart) {
      weekSeconds += s.seconds;
      weekQuestions += s.questions;
      weekSessions += 1;
      const bucket = bySubjectMap.get(s.subject);
      if (bucket) {
        bucket.seconds += s.seconds;
        bucket.questions += s.questions;
      }
    }
  }

  // Streak: consecutive days ending today or yesterday with >=1 session.
  let streakDays = 0;
  const cursor = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (!daysWithSessions.has(dayKey(cursor.getTime()))) {
    cursor.setDate(cursor.getDate() - 1); // streak may still count via yesterday
  }
  while (daysWithSessions.has(dayKey(cursor.getTime()))) {
    streakDays += 1;
    cursor.setDate(cursor.getDate() - 1);
    if (streakDays > 3650) break;
  }

  const bySubject = SUBJECT_ORDER.map((subject) => {
    const bucket = bySubjectMap.get(subject) ?? { seconds: 0, questions: 0 };
    return { subject, seconds: bucket.seconds, questions: bucket.questions };
  });

  const recent = [...sessions]
    .sort((a, b) => b.endedAt - a.endedAt || b.startedAt - a.startedAt)
    .slice(0, 5);

  return {
    todaySeconds,
    todayQuestions,
    todaySessions,
    weekSeconds,
    weekQuestions,
    weekSessions,
    streakDays,
    bySubject,
    recent,
  };
}
