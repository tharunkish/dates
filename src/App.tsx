import React, { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import {
  Plus,
  Search,
  Settings,
  ArrowUpRight,
  Clock,
  MapPin,
  Target,
  Crosshair,
} from 'lucide-react';
import type {
  ActiveSession,
  ChapterItem,
  ChapterStage,
  ExamCategory,
  ExamEntry,
  ExamResult,
  StudySession,
  SubjectKey,
  TodoItem,
} from './types';
import { SEED_EXAMS } from './data/seedExams';
import {
  CATEGORY_META,
  formatReadableDate,
  getCountdown,
  getExamDateTime,
  getExamMeta,
  getPortionStats,
} from './utils/examUtils';
import {
  autoDistributeExamChapters,
  clearExamPlan,
  getChapterKey,
  moveCarryOverToToday,
  moveChapterInPlan,
  setStageForChapterKey,
  type MoveChapterPayload,
  type PlanTask,
} from './utils/planUtils';
import { formatDuration, getActiveElapsedSeconds, mergeSessions, sanitizeSessions } from './utils/sessionUtils';
import { TasksPanel } from './components/TasksPanel';
import { ExamCard } from './components/ExamCard';

const ExamDetailModal = lazy(() =>
  import('./components/ExamDetailModal').then((m) => ({ default: m.ExamDetailModal }))
);
const ExamFormModal = lazy(() =>
  import('./components/ExamFormModal').then((m) => ({ default: m.ExamFormModal }))
);
const CalendarView = lazy(() =>
  import('./components/CalendarView').then((m) => ({ default: m.CalendarView }))
);
const SettingsModal = lazy(() =>
  import('./components/SettingsModal').then((m) => ({ default: m.SettingsModal }))
);
const EveningReviewModal = lazy(() =>
  import('./components/EveningReviewModal').then((m) => ({ default: m.EveningReviewModal }))
);
const ScoreTrendView = lazy(() =>
  import('./components/ScoreTrendView').then((m) => ({ default: m.ScoreTrendView }))
);
const FocusMode = lazy(() =>
  import('./components/FocusMode').then((m) => ({ default: m.FocusMode }))
);
const PlanView = lazy(() =>
  import('./components/PlanView').then((m) => ({ default: m.PlanView }))
);
const SessionBar = lazy(() =>
  import('./components/SessionBar').then((m) => ({ default: m.SessionBar }))
);

const STORAGE_KEY = 'jee_dates_v11';
// Focus Mode is parked for now (2026-12-12) ? flip to true to re-enable it everywhere.
const FOCUS_MODE_ENABLED = false;
const LEGACY_KEYS = ['jee_dates_v10', 'jee_dates_v9', 'jee_dates_v8', 'jee_dates_v7', 'jee_dates_v6', 'jee_dates_v5', 'jee_dates_v4', 'jee_dates_v3', 'jee_dates_v2', 'jee_dates_v1'];
const CATEGORIES: Array<'ALL' | ExamCategory> = ['ALL', 'JEE', 'MOCK', 'KCET', 'PREBOARD', 'BOARD', 'DEADLINE'];

function isOnlyFullSyllabus(list?: ChapterItem[]): boolean {
  return Boolean(
    list &&
      list.length === 1 &&
      list[0].name.trim().toLowerCase() === 'full syllabus'
  );
}

const FULL_PORTION_EXAM_IDS = new Set([
  'kcet-ft-01', 'kcet-ft-02', 'kcet-ft-03', 'kcet-ft-04', 'kcet-ft-05', 'kcet-2027',
  'jm-ft-01', 'jm-ft-02-kota', 'jm-ft-03-blr', 'jm-aiot-kota', 'jm-ft-04-kota',
  'jm-ft-05-blr', 'jm-ft-06-kota', 'jm-ft-07-blr', 'jee-main-s1-window', 'jee-main-s2-window',
  'jee-adv-2027',
]);

const CHAPTER_NAME_ALIASES: Record<string, string> = {
  // Physics (safe 1-to-1)
  'ac': 'Alternating Currents',
  'alternating current': 'Alternating Currents',
  'emi': 'Electromagnetic Induction',
  'e.m. waves': 'Electromagnetic Waves',
  'mec': 'Magnetic Effects of Current',
  'moving charges and magnetism': 'Magnetic Effects of Current',
  'magnetism and matter': 'Magnetism',
  // Chemistry (safe 1-to-1)
  'ioc: chemical bonding': 'Chemical Bonding and Molecular Structure',
  'ioc: co-ordination compound': 'Coordination Compounds',
  'ioc: d-block & f-block': 'd- and f-Block Elements',
  'the d- and f-block elements': 'd- and f-Block Elements',
  'ioc: p-block': 'p-Block Elements',
  'ioc: periodic table': 'Periodic Table',
  'oc: biomolecules / amino acids': 'Biomolecules',
  'oc: biomolecules': 'Biomolecules',
  'oc: goc': 'GOC',
  'oc: hydrocarbon': 'Hydrocarbons',
  'oc: practical organic chemistry': 'Practical Chemistry',
  'pc: atomic structure': 'Atomic Structure',
  'pc: chemical kinetics': 'Chemical Kinetics',
  'pc: electrochemistry': 'Electrochemistry',
  'pc: liquid solution': 'Solutions',
  'pc: mole concept': 'Some Basic Concepts in Chemistry',
  'pc: redox': 'Redox Reactions',
  'pc: thermodynamics': 'Chemical Thermodynamics',
  // Maths (safe 1-to-1)
  '3-d geometry': 'Three-Dimensional Geometry',
  'differential equation': 'Differential Equations',
  'permutation & combination': 'Permutations and Combinations',
  'sequence & series': 'Sequence and Series',
  'vectors': 'Vector Algebra',
  'integrals': 'Integral Calculus',
};

function normalizeAlias(name: string): string {
  return CHAPTER_NAME_ALIASES[name.trim().toLowerCase()] ?? name;
}

function sameChapterNames(a?: ChapterItem[], b?: ChapterItem[]): boolean {
  if (!a || !b || a.length !== b.length) return false;
  return a.every((ch, i) => ch.name === b[i].name);
}

function upgradeFullSyllabusPortions(list: ExamEntry[]): { exams: ExamEntry[]; changed: boolean } {
  const seedById = new Map(SEED_EXAMS.map((s) => [s.id, s]));
  let changed = false;
  const next = list.map((ex) => {
    const seed = seedById.get(ex.id);
    const isFullExam = FULL_PORTION_EXAM_IDS.has(ex.id);
    const subjects: SubjectKey[] = ['physics', 'chemistry', 'maths', 'cs', 'english'];
    let exChanged = false;
    const portions = { ...ex.portions };
    for (const subj of subjects) {
      const currentList = ex.portions[subj];
      if (!currentList) continue;
      const seedList = seed?.portions[subj];
      const shouldReplace =
        Boolean(seedList && seedList.length > 0 && !isOnlyFullSyllabus(seedList)) &&
        (isOnlyFullSyllabus(currentList) ||
          (isFullExam && (subj === 'physics' || subj === 'chemistry' || subj === 'maths') && !sameChapterNames(currentList, seedList)));
      if (shouldReplace && seedList) {
        const prevByName = new Map(
          currentList.map((ch) => [normalizeAlias(ch.name).trim().toLowerCase(), ch])
        );
        portions[subj] = seedList.map((ch) => {
          const prev = prevByName.get(ch.name.trim().toLowerCase());
          return prev ? { ...prev, id: ch.id, name: ch.name } : { ...ch };
        });
        exChanged = true;
      } else {
        // Safe in-place rename preserving every status field (stage, done, notes, flagged, confidence, plannedDate).
        let listChanged = false;
        const renamed = currentList.map((ch) => {
          const nextName = normalizeAlias(ch.name);
          if (nextName === ch.name) return ch;
          listChanged = true;
          return { ...ch, name: nextName };
        });
        if (listChanged) {
          portions[subj] = renamed;
          exChanged = true;
        }
      }
    }
    if (!exChanged) return ex;
    changed = true;
    return { ...ex, portions };
  });
  return { exams: changed ? next : list, changed };
}

function loadInitialExams(): ExamEntry[] {
  try {
    const current = localStorage.getItem(STORAGE_KEY);
    if (current) {
      const parsed = JSON.parse(current);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return upgradeFullSyllabusPortions(parsed).exams;
      }
    }

    // Preserve user's checked chapters from any previous storage version
    for (const oldKey of LEGACY_KEYS) {
      const raw = localStorage.getItem(oldKey);
      if (!raw) continue;
      const oldList = JSON.parse(raw) as ExamEntry[];
      if (!Array.isArray(oldList)) continue;

      const doneMap = new Map<string, Set<string>>();
      const resultMap = new Map<string, ExamResult>();
      const twoPassMap = new Map<string, boolean>();
      const seedIds = new Set(SEED_EXAMS.map((s) => s.id));
      const customExams: ExamEntry[] = [];

      for (const ex of oldList) {
        if (!seedIds.has(ex.id)) {
          customExams.push(ex);
          continue;
        }
        if (ex.result) resultMap.set(ex.id, ex.result);
        if (ex.twoPass) twoPassMap.set(ex.id, true);
        const doneNames = new Set<string>();
        for (const ch of [...ex.portions.physics, ...ex.portions.chemistry, ...ex.portions.maths, ...(ex.portions.cs ?? []), ...(ex.portions.english ?? [])]) {
          if (ch.done) doneNames.add(ch.name.toLowerCase());
        }
        if (doneNames.size > 0) doneMap.set(ex.id, doneNames);
      }

      const merged = SEED_EXAMS.map((ex) => {
        const doneNames = doneMap.get(ex.id);
        const savedResult = resultMap.get(ex.id);
        return {
          ...ex,
          ...(savedResult ? { result: savedResult } : {}),
          ...(twoPassMap.get(ex.id) ? { twoPass: true } : {}),
          ...(doneNames
            ? {
                portions: {
                  physics: ex.portions.physics.map((c) => ({ ...c, done: doneNames.has(c.name.toLowerCase()) })),
                  chemistry: ex.portions.chemistry.map((c) => ({ ...c, done: doneNames.has(c.name.toLowerCase()) })),
                  maths: ex.portions.maths.map((c) => ({ ...c, done: doneNames.has(c.name.toLowerCase()) })),
                  ...(ex.portions.cs ? { cs: ex.portions.cs.map((c) => ({ ...c, done: doneNames.has(c.name.toLowerCase()) })) } : {}),
                  ...(ex.portions.english ? { english: ex.portions.english.map((c) => ({ ...c, done: doneNames.has(c.name.toLowerCase()) })) } : {}),
                },
              }
            : {}),
        };
      });
      return [...merged, ...customExams];
    }
  } catch {
    // ignore storage errors
  }
  return SEED_EXAMS;
}

function getGroupKey(dateStr: string, now: Date): string {
  const d = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return 'Other';
  const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const targetMidnight = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const diffDays = Math.round((targetMidnight - todayMidnight) / (1000 * 60 * 60 * 24));
  if (diffDays >= 0 && diffDays <= 7) return 'This Week';
  if (diffDays > 7 && diffDays <= 14) return 'Next Week';
  return d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
}

function todoStamp(t: TodoItem): number {
  return t.updatedAt ?? t.createdAt ?? 0;
}

function sanitizeTodos(raw: unknown): TodoItem[] {
  if (!Array.isArray(raw)) return [];
  const byId = new Map<string, TodoItem>();
  for (const entry of raw as Array<Record<string, unknown>>) {
    if (!entry || typeof entry.id !== 'string' || !entry.id || typeof entry.text !== 'string') continue;
    const item: TodoItem = {
      id: entry.id,
      text: entry.text,
      done: entry.done === true,
      ...(entry.pinned === true ? { pinned: true } : {}),
      ...(typeof entry.dueDate === 'string' ? { dueDate: entry.dueDate } : {}),
      ...(typeof entry.createdAt === 'number' ? { createdAt: entry.createdAt } : {}),
      ...(typeof entry.updatedAt === 'number' ? { updatedAt: entry.updatedAt } : {}),
      ...(entry.deleted === true ? { deleted: true } : {}),
    };
    const prev = byId.get(item.id);
    if (!prev || todoStamp(item) >= todoStamp(prev)) byId.set(item.id, item);
  }
  return Array.from(byId.values());
}

function mergeTodos(local: TodoItem[], remote: TodoItem[]): TodoItem[] {
  const byId = new Map<string, TodoItem>();
  for (const t of sanitizeTodos(local)) byId.set(t.id, t);
  for (const t of sanitizeTodos(remote)) {
    const prev = byId.get(t.id);
    if (!prev || todoStamp(t) >= todoStamp(prev)) byId.set(t.id, t);
  }
  return Array.from(byId.values());
}

export function App() {
  const [exams, setExams] = useState<ExamEntry[]>(loadInitialExams);
  const examsRef = useRef<ExamEntry[]>(exams);
  useEffect(() => {
    examsRef.current = exams;
  }, [exams]);
  const [todos, setTodos] = useState<TodoItem[]>(() => {
    try {
      const raw = localStorage.getItem('jee_todos_v1');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return sanitizeTodos(parsed);
      }
    } catch {
      // ignore
    }
    return [];
  });

  const todosRef = useRef<TodoItem[]>(todos);
  useEffect(() => {
    todosRef.current = todos;
  }, [todos]);

  const [sessions, setSessions] = useState<StudySession[]>(() => {
    try {
      const raw = localStorage.getItem('jee_sessions_v1');
      if (raw) return sanitizeSessions(JSON.parse(raw));
    } catch {
      // ignore
    }
    return [];
  });
  const sessionsRef = useRef<StudySession[]>(sessions);
  useEffect(() => {
    sessionsRef.current = sessions;
  }, [sessions]);

  const [activeSession, setActiveSession] = useState<ActiveSession | null>(() => {
    try {
      const raw = localStorage.getItem('jee_active_session_v1');
      if (raw) {
        const parsed = JSON.parse(raw) as Record<string, unknown>;
        if (
          parsed &&
          typeof parsed.id === 'string' &&
          typeof parsed.chapterKey === 'string' &&
          typeof parsed.chapterName === 'string' &&
          typeof parsed.subject === 'string' &&
          (parsed.targetStage === 'theory' ||
            parsed.targetStage === 'practice' ||
            parsed.targetStage === 'revised') &&
          typeof parsed.startedAt === 'number' &&
          typeof parsed.questions === 'number'
        ) {
          return {
            id: parsed.id,
            chapterKey: parsed.chapterKey,
            chapterName: parsed.chapterName,
            subject: parsed.subject as SubjectKey,
            targetStage: parsed.targetStage as ChapterStage,
            ...(typeof parsed.examId === 'string' && parsed.examId ? { examId: parsed.examId } : {}),
            startedAt: parsed.startedAt,
            questions: Math.max(0, Math.floor(parsed.questions)),
          };
        }
      }
    } catch {
      // ignore
    }
    return null;
  });
  const activeSessionRef = useRef<ActiveSession | null>(activeSession);
  useEffect(() => {
    activeSessionRef.current = activeSession;
  }, [activeSession]);

  const [selectedPlanExamIds, setSelectedPlanExamIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem('jee_plan_selected_exams_v1');
      if (raw != null) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed.filter((id): id is string => typeof id === 'string');
      }
    } catch {
      // ignore
    }
    const nowMs = Date.now();
    const upcoming = exams
      .filter((e) => e.category !== 'DEADLINE' && getExamDateTime(e).getTime() >= nowMs)
      .sort((a, b) => getExamDateTime(a).getTime() - getExamDateTime(b).getTime());
    return upcoming.length > 0 ? [upcoming[0].id] : [];
  });

  const validSelectedPlanExamIds = useMemo(() => {
    const ids = new Set(exams.map((e) => e.id));
    return selectedPlanExamIds.filter((id) => ids.has(id));
  }, [exams, selectedPlanExamIds]);

  const [now, setNow] = useState<Date>(() => new Date());
  const [filter, setFilter] = useState<'ALL' | ExamCategory>('ALL');
  const [viewMode, setViewMode] = useState<'timeline' | 'calendar' | 'plan' | 'scores'>('timeline');
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth <= 860 : false
  );
  const [mobileTab, setMobileTab] = useState<'exams' | 'calendar' | 'plan' | 'tasks' | 'scores'>('exams');
  const [nextUpExpanded, setNextUpExpanded] = useState(false);

  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth <= 860);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  const [search, setSearch] = useState('');
  const [showPast, setShowPast] = useState(false);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [focusModeId, setFocusModeId] = useState<string | null>(null);
  const [focusedId, setFocusedId] = useState<string | null>(null);
  const [activeIndex, setActiveIndex] = useState<number>(-1);
  const [formOpen, setFormOpen] = useState(false);
  const [editingExam, setEditingExam] = useState<ExamEntry | null>(null);
  const [prefillDate, setPrefillDate] = useState<string | null>(null);

  // Cloud Sync (Cloudflare Worker + KV with ETag 304 + 800ms debounce)
  const [syncUrl, setSyncUrl] = useState(() => localStorage.getItem('jee_sync_url') ?? '');
  const [syncKey, setSyncKey] = useState(() => localStorage.getItem('jee_sync_key') ?? '');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 2200);
  };
  const [syncStatus, setSyncStatus] = useState<'off' | 'syncing' | 'synced' | 'error'>(() =>
    localStorage.getItem('jee_sync_url') && localStorage.getItem('jee_sync_key') ? 'synced' : 'off'
  );
  const lastUpdatedAtRef = useRef<string>(localStorage.getItem('jee_sync_updated_at') ?? '');
  const skipNextPushRef = useRef(false);

  const searchRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(exams));
      localStorage.setItem('jee_todos_v1', JSON.stringify(todos));
      localStorage.setItem('jee_sessions_v1', JSON.stringify(sessions));
    } catch {
      // ignore
    }
  }, [exams, todos, sessions]);

  useEffect(() => {
    try {
      if (activeSession) {
        localStorage.setItem('jee_active_session_v1', JSON.stringify(activeSession));
      } else {
        localStorage.removeItem('jee_active_session_v1');
      }
    } catch {
      // ignore
    }
  }, [activeSession]);

  useEffect(() => {
    try {
      localStorage.setItem('jee_plan_selected_exams_v1', JSON.stringify(selectedPlanExamIds));
    } catch {
      // ignore
    }
  }, [selectedPlanExamIds]);

  // Pull from Cloudflare Worker on load & window focus (ETag 304 if unchanged)
  useEffect(() => {
    if (!syncUrl || !syncKey) {
      setSyncStatus('off');
      return;
    }

    const pull = async () => {
      try {
        setSyncStatus('syncing');
        const headers: Record<string, string> = { 'X-Sync-Key': syncKey };
        if (lastUpdatedAtRef.current) {
          headers['If-None-Match'] = `"${lastUpdatedAtRef.current}"`;
        }
        const res = await fetch(syncUrl, { method: 'GET', headers });
        if (res.status === 304) {
          setSyncStatus('synced');
          return;
        }
        if (!res.ok) throw new Error('Sync pull failed');
        const data = await res.json();
        if (Array.isArray(data.exams) && data.updatedAt) {
          lastUpdatedAtRef.current = String(data.updatedAt);
          localStorage.setItem('jee_sync_updated_at', lastUpdatedAtRef.current);
          const upgradedRemote = upgradeFullSyllabusPortions(data.exams);
          setExams(upgradedRemote.exams);
          const remoteTodos = Array.isArray(data.todos) ? sanitizeTodos(data.todos) : [];
          const remoteSessions = sanitizeSessions(data.sessions);
          let diverged = upgradedRemote.changed;
          if (Array.isArray(data.todos)) {
            const mergedTodos = mergeTodos(todosRef.current, remoteTodos);
            // If anything local wins (newer edit, local-only add, tombstone), the merged
            // state diverges from remote and must be pushed back ? skip only when identical.
            const remoteById = new Map(remoteTodos.map((t) => [t.id, t]));
            diverged =
              mergedTodos.length !== remoteTodos.length ||
              mergedTodos.some((t) => {
                const r = remoteById.get(t.id);
                return (
                  !r ||
                  todoStamp(r) !== todoStamp(t) ||
                  r.text !== t.text ||
                  r.done !== t.done ||
                  Boolean(r.deleted) !== Boolean(t.deleted)
                );
              });
            setTodos(mergedTodos);
          }
          const mergedSessions = mergeSessions(sessionsRef.current, remoteSessions);
          const remoteSessionIds = new Set(remoteSessions.map((s) => s.id));
          const sessionsDiverged =
            mergedSessions.length !== remoteSessions.length ||
            mergedSessions.some((s) => !remoteSessionIds.has(s.id));
          if (sessionsDiverged) diverged = true;
          setSessions(mergedSessions);
          // Sessions are append-only unions: an older worker that drops the field
          // would return none; never let an empty remote wipe local history, and
          // still push the local union back so it persists once the worker supports it.
          skipNextPushRef.current = !diverged;
        }
        setSyncStatus('synced');
      } catch {
        setSyncStatus('error');
      }
    };

    const onVisible = () => {
      if (document.visibilityState === 'visible') pull();
    };

    pull();
    window.addEventListener('focus', pull);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.removeEventListener('focus', pull);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [syncUrl, syncKey]);

  // Debounced push (800ms) on local edits
  useEffect(() => {
    if (!syncUrl || !syncKey) return;
    if (skipNextPushRef.current) {
      skipNextPushRef.current = false;
      return;
    }

    const timer = setTimeout(async () => {
      const put = (
        payloadExams: ExamEntry[],
        payloadTodos: TodoItem[],
        payloadSessions: StudySession[],
        updatedAt: string,
        etag: string
      ) =>
        fetch(syncUrl, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            'X-Sync-Key': syncKey,
            ...(etag ? { 'If-Match': '"' + etag + '"' } : {}),
          },
          body: JSON.stringify({
            exams: payloadExams,
            todos: payloadTodos,
            sessions: payloadSessions,
            updatedAt,
          }),
        });

      try {
        setSyncStatus('syncing');
        const updatedAt = String(Date.now());
        const res = await put(exams, todos, sessions, updatedAt, lastUpdatedAtRef.current);
        if (res.status === 412) {
          // Another device pushed first: pull, merge todos by updatedAt (tombstones
          // included) and sessions by union, then retry once against the fresh ETag
          // instead of clobbering.
          const getRes = await fetch(syncUrl, { method: 'GET', headers: { 'X-Sync-Key': syncKey } });
          if (!getRes.ok) throw new Error('Sync push conflict pull failed');
          const data = await getRes.json();
          const remoteTodos = Array.isArray(data.todos) ? sanitizeTodos(data.todos) : [];
          const remoteSessions = sanitizeSessions(data.sessions);
          const remoteExams = Array.isArray(data.exams) ? (data.exams as ExamEntry[]) : exams;
          const mergedTodos = mergeTodos(todos, remoteTodos);
          const mergedSessions = mergeSessions(sessionsRef.current, remoteSessions);
          const retryAt = String(Date.now());
          const retryRes = await put(
            remoteExams,
            mergedTodos,
            mergedSessions,
            retryAt,
            data.updatedAt ? String(data.updatedAt) : ''
          );
          if (!retryRes.ok) throw new Error('Sync push failed');
          skipNextPushRef.current = true;
          lastUpdatedAtRef.current = retryAt;
          localStorage.setItem('jee_sync_updated_at', retryAt);
          setExams(remoteExams);
          setTodos(mergedTodos);
          setSessions(mergedSessions);
          setSyncStatus('synced');
          return;
        }
        if (!res.ok) throw new Error('Sync push failed');
        lastUpdatedAtRef.current = updatedAt;
        localStorage.setItem('jee_sync_updated_at', updatedAt);
        setSyncStatus('synced');
      } catch {
        setSyncStatus('error');
      }
    }, 800);

    return () => clearTimeout(timer);
  }, [exams, todos, sessions, syncUrl, syncKey]);

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(id);
  }, []);

  const sortedExams = useMemo(() => {
    return [...exams].sort((a, b) => getExamDateTime(a).getTime() - getExamDateTime(b).getTime());
  }, [exams]);

  const upcomingExams = useMemo(() => {
    return sortedExams.filter((e) => !getCountdown(e, now).isPast);
  }, [sortedExams, now]);

  const nextUp = upcomingExams[0] ?? null;
  const heroExam = useMemo(
    () => (focusedId ? exams.find((e) => e.id === focusedId) ?? nextUp : nextUp),
    [focusedId, exams, nextUp]
  );

  const telemetry = useMemo(() => {
    const mocksLeft = upcomingExams.filter((e) => e.category === 'MOCK').length;
    let totalChapters = 0;
    let doneChapters = 0;
    for (const e of upcomingExams) {
      const s = getPortionStats(e);
      totalChapters += s.total;
      doneChapters += s.done;
    }
    return {
      upcomingCount: upcomingExams.length,
      mocksLeft,
      doneChapters,
      totalChapters,
    };
  }, [upcomingExams]);

  const categoryCounts = useMemo(() => {
    const counts: Record<'ALL' | ExamCategory, number> = {
      ALL: 0,
      JEE: 0,
      MOCK: 0,
      KCET: 0,
      PREBOARD: 0,
      BOARD: 0,
      DEADLINE: 0,
    };
    for (const e of sortedExams) {
      if (!showPast && getCountdown(e, now).isPast) continue;
      counts.ALL += 1;
      const metaLabel = getExamMeta(e).label.toUpperCase();
      if (metaLabel === 'KCET') counts.KCET += 1;
      else counts[e.category] += 1;
    }
    return counts;
  }, [sortedExams, showPast, now]);

  const filteredExams = useMemo(() => {
    const q = search.trim().toLowerCase();
    return sortedExams.filter((exam) => {
      const cd = getCountdown(exam, now);
      if (!showPast && cd.isPast) return false;
      if (filter !== 'ALL') {
        const isKcet = getExamMeta(exam).label === 'KCET';
        if (filter === 'KCET' && !isKcet) return false;
        if (filter !== 'KCET' && (exam.category !== filter || isKcet)) return false;
      }
      if (!q) return true;

      const inTitle = exam.title.toLowerCase().includes(q);
      const inVenue = (exam.venue ?? '').toLowerCase().includes(q);
      const inChapters = [
        ...exam.portions.physics,
        ...exam.portions.chemistry,
        ...exam.portions.maths,
      ].some((c) => c.name.toLowerCase().includes(q));

      return inTitle || inVenue || inChapters;
    });
  }, [sortedExams, filter, search, showPast, now]);

  const groupedByMonth = useMemo(() => {
    const groups: Array<{ month: string; items: ExamEntry[] }> = [];
    for (const exam of filteredExams) {
      const month = getGroupKey(exam.date, now);
      const last = groups[groups.length - 1];
      if (last && last.month === month) {
        last.items.push(exam);
      } else {
        groups.push({ month, items: [exam] });
      }
    }
    return groups;
  }, [filteredExams, now]);

  const focusExam = useMemo(
    () => exams.find((e) => e.id === focusModeId) ?? null,
    [exams, focusModeId]
  );

  const selectedExam = useMemo(
    () => exams.find((e) => e.id === selectedId) ?? null,
    [exams, selectedId]
  );

  // Keyboard shortcuts: N = new, / = search, 1/2/3 or [/]/] = view, J/K or Up/Down = navigate, Enter = inspect, Esc = close
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      const isTyping = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';

      if (e.key === 'Escape') {
        setSelectedId(null);
        setFocusModeId(null);
        setFormOpen(false);
        setEditingExam(null);
        setSettingsOpen(false);
        setReviewOpen(false);
        return;
      }
      if (isTyping) return;

      if (e.key === 'n' || e.key === 'N') {
        e.preventDefault();
        setEditingExam(null);
        setFormOpen(true);
      } else if (e.key === '/') {
        e.preventDefault();
        e.stopPropagation();
        requestAnimationFrame(() => searchRef.current?.focus());
      } else if (e.key === '1' || e.key === '[') {
        e.preventDefault();
        setViewMode('timeline');
      } else if (e.key === '2' || e.key === ']') {
        e.preventDefault();
        setViewMode('calendar');
      } else if (e.key === '3') {
        e.preventDefault();
        setViewMode('plan');
      } else if ((e.key === 'f' || e.key === 'F') && FOCUS_MODE_ENABLED) {
        e.preventDefault();
        const target =
          selectedExam ??
          (viewMode === 'timeline' && activeIndex >= 0 ? filteredExams[activeIndex] : null) ??
          heroExam;
        if (target) setFocusModeId(target.id);
      } else if (viewMode === 'timeline' && filteredExams.length > 0) {
        if (e.key === 'j' || e.key === 'J' || e.key === 'ArrowDown') {
          e.preventDefault();
          setActiveIndex((prev) => Math.min(prev + 1, filteredExams.length - 1));
        } else if (e.key === 'k' || e.key === 'K' || e.key === 'ArrowUp') {
          e.preventDefault();
          setActiveIndex((prev) => Math.max(prev - 1, 0));
        } else if (e.key === 'Enter' && activeIndex >= 0 && filteredExams[activeIndex]) {
          e.preventDefault();
          setSelectedId(filteredExams[activeIndex].id);
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [viewMode, filteredExams, activeIndex, heroExam, selectedExam]);

  const handleAddTodo = (text: string) => {
    const nowTs = Date.now();
    const id =
      typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? 't-' + crypto.randomUUID()
        : 't-' + nowTs.toString(36) + '-' + Math.random().toString(36).slice(2, 8);
    setTodos((prev) => [
      { id, text, done: false, createdAt: nowTs, updatedAt: nowTs },
      ...prev,
    ]);
  };
  const handleToggleTodo = (id: string) =>
    setTodos((prev) =>
      prev.map((t) => (t.id === id ? { ...t, done: !t.done, updatedAt: Date.now() } : t))
    );
  const handlePinTodo = (id: string) =>
    setTodos((prev) =>
      prev.map((t) => (t.id === id ? { ...t, pinned: !t.pinned, updatedAt: Date.now() } : t))
    );
  const handleEditTodo = (id: string, text: string) =>
    setTodos((prev) =>
      prev.map((t) => (t.id === id ? { ...t, text, updatedAt: Date.now() } : t))
    );
  // Deletion = tombstone (hidden), so the delete propagates through sync instead of resurrecting.
  const handleDeleteTodo = (id: string) =>
    setTodos((prev) =>
      prev.map((t) => (t.id === id && !t.deleted ? { ...t, deleted: true, updatedAt: Date.now() } : t))
    );
  const handleClearDoneTodos = () =>
    setTodos((prev) =>
      prev.map((t) => (t.done && !t.deleted ? { ...t, deleted: true, updatedAt: Date.now() } : t))
    );

  const handleSetStageByKey = (chapterKey: string, stage: ChapterStage) => {
    setExams((prev) => setStageForChapterKey(prev, chapterKey, stage));
  };

  const handleSetChapterStage = (examId: string, subject: SubjectKey, chapterId: string, stage: ChapterStage) => {
    const exam = examsRef.current.find((e) => e.id === examId);
    const chapter = exam?.portions[subject]?.find((c) => c.id === chapterId);
    if (!chapter) return;
    const chapterKey = getChapterKey(subject, chapter.name);
    setExams((prev) => setStageForChapterKey(prev, chapterKey, stage));
  };

  const handleStartSession = (task: PlanTask) => {
    if (activeSessionRef.current) {
      showToast('Finish or discard current session first');
      return;
    }
    const startedAt = Date.now();
    const id =
      typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? 's-' + crypto.randomUUID()
        : 's-' + startedAt.toString(36) + '-' + Math.random().toString(36).slice(2, 8);
    const next: ActiveSession = {
      id,
      chapterKey: task.chapterKey,
      chapterName: task.chapterName,
      subject: task.subject,
      targetStage: task.targetStage,
      ...(task.examId ? { examId: task.examId } : {}),
      startedAt,
      mode: 'open',
      pausedMs: 0,
      questions: 0,
    };
    setActiveSession(next);
    showToast(`Session started: ${task.chapterName}`);
  };

  const handleTogglePauseSession = () => {
    const active = activeSessionRef.current;
    if (!active) return;
    if (active.pausedAt !== undefined) {
      setActiveSession({
        ...active,
        pausedAt: undefined,
        pausedMs: (active.pausedMs ?? 0) + (Date.now() - active.pausedAt),
      });
    } else {
      setActiveSession({ ...active, pausedAt: Date.now() });
    }
  };

  const handleChangeSessionMode = (mode: 'open' | 'countdown', durationSeconds?: number) => {
    const active = activeSessionRef.current;
    if (!active) return;
    setActiveSession({
      ...active,
      mode,
      ...(mode === 'countdown' ? { durationSeconds } : {}),
    });
  };

  const handleFinishSession = (mode: 'complete' | 'stop' | 'discard', finalQuestions?: number) => {
    const active = activeSessionRef.current;
    if (!active) return;
    if (mode !== 'discard') {
      const endedAt = Date.now();
      const seconds = Math.max(1, getActiveElapsedSeconds(active, endedAt));
      const questions =
        finalQuestions !== undefined
          ? Math.max(0, Math.floor(finalQuestions))
          : Math.max(0, active.questions);
      const finished: StudySession = {
        id: active.id,
        chapterKey: active.chapterKey,
        chapterName: active.chapterName,
        subject: active.subject,
        startedAt: active.startedAt,
        endedAt,
        seconds,
        questions,
        ...(active.examId ? { examId: active.examId } : {}),
      };
      setSessions((prev) => mergeSessions([finished], prev));
      if (mode === 'complete') {
        setExams((prev) => setStageForChapterKey(prev, active.chapterKey, active.targetStage));
      }
      showToast(
        mode === 'complete'
          ? `Completed ${active.chapterName} · ${formatDuration(seconds)} · ${finished.questions} Qs`
          : `Session logged: ${formatDuration(seconds)} · ${finished.questions} Qs`
      );
    } else {
      showToast('Session discarded');
    }
    setActiveSession(null);
  };

  const handleMoveChapter = (payload: MoveChapterPayload) =>
    setExams((prev) => moveChapterInPlan(prev, validSelectedPlanExamIds, payload, now));

  const handleAutoDistribute = (examIds: string[]) => {
    setExams((prev) => autoDistributeExamChapters(prev, examIds, now));
    showToast('Plan auto-spread across days');
  };

  const handleClearExamPlan = (examIds: string[]) => {
    setExams((prev) => clearExamPlan(prev, examIds));
    showToast('Plan cleared to Unscheduled');
  };

  const handleMoveCarryOverToToday = (examIds: string[]) => {
    setExams((prev) => moveCarryOverToToday(prev, examIds, now));
    showToast('Moved carry-over to Today');
  };

  const handleUpdateChapter = (
    examId: string,
    subject: SubjectKey,
    chapterId: string,
    patch: Partial<Pick<ChapterItem, 'confidence' | 'notes' | 'flagged'>>
  ) => {
    setExams((prev) =>
      prev.map((ex) => {
        if (ex.id !== examId) return ex;
        return {
          ...ex,
          portions: {
            ...ex.portions,
            [subject]: (ex.portions[subject] ?? []).map((ch) => {
              if (ch.id !== chapterId) return ch;
              const next: ChapterItem = { ...ch, ...patch };
              const trimmed = next.notes?.trim();
              if (trimmed) next.notes = trimmed;
              else delete next.notes;
              if (!next.confidence) delete next.confidence;
              if (!next.flagged) delete next.flagged;
              return next;
            }),
          },
        };
      })
    );
  };

  const handleAddChapter = (examId: string, subject: SubjectKey, name: string) => {
    setExams((prev) =>
      prev.map((ex) => {
        if (ex.id !== examId) return ex;
        return {
          ...ex,
          portions: {
            ...ex.portions,
            [subject]: [
              ...(ex.portions[subject] ?? []),
              { id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, name, done: false },
            ],
          },
        };
      })
    );
  };

  const handleRemoveChapter = (examId: string, subject: SubjectKey, chapterId: string) => {
    setExams((prev) =>
      prev.map((ex) => {
        if (ex.id !== examId) return ex;
        return {
          ...ex,
          portions: {
            ...ex.portions,
            [subject]: (ex.portions[subject] ?? []).filter((ch) => ch.id !== chapterId),
          },
        };
      })
    );
  };

  const handleSaveExam = (entry: ExamEntry) => {
    setExams((prev) => {
      const existing = prev.find((e) => e.id === entry.id);
      if (!existing) return [...prev, entry];
      // Fields a form save does not carry must not be wiped (e.g. 2-Pass mode)
      const portions = { ...existing.portions, ...entry.portions };
      if (!portions.cs && existing.portions.cs) portions.cs = existing.portions.cs;
      if (!portions.english && existing.portions.english)
        portions.english = existing.portions.english;
      const merged: ExamEntry = {
        ...existing,
        ...entry,
        portions,
        twoPass: entry.twoPass ?? existing.twoPass,
        result: entry.result ?? existing.result,
      };
      return prev.map((e) => (e.id === entry.id ? merged : e));
    });
    setFormOpen(false);
    setEditingExam(null);
  };

  const handleDeleteExam = (examId: string) => {
    setExams((prev) => prev.filter((e) => e.id !== examId));
    setSelectedId(null);
  };

  const handleSaveResult = (examId: string, result: ExamResult | undefined) => {
    setExams((prev) => prev.map((e) => (e.id === examId ? { ...e, result } : e)));
    showToast('Score saved');
  };

  const handleExport = () => {
    const blob = new Blob([JSON.stringify({ exams, todos, sessions }, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `jee-dates-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportICS = () => {
    const pad = (n: number) => String(n).padStart(2, '0');
    const toICSDate = (d: Date) =>
      `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}T${pad(d.getHours())}${pad(
        d.getMinutes()
      )}00`;

    const lines = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//JEE Dates//Exam Schedule//EN',
      'CALSCALE:GREGORIAN',
    ];

    for (const ex of sortedExams) {
      const start = getExamDateTime(ex);
      const end = new Date(start.getTime() + 3 * 60 * 60 * 1000);
      const descParts: string[] = [];
      if (ex.notes) descParts.push(ex.notes);
      if (ex.portions.physics.length)
        descParts.push(`Physics: ${ex.portions.physics.map((c) => c.name).join(', ')}`);
      if (ex.portions.chemistry.length)
        descParts.push(`Chemistry: ${ex.portions.chemistry.map((c) => c.name).join(', ')}`);
      if (ex.portions.maths.length)
        descParts.push(`Maths: ${ex.portions.maths.map((c) => c.name).join(', ')}`);

      lines.push(
        'BEGIN:VEVENT',
        `UID:${ex.id}@jeedates`,
        `DTSTART:${toICSDate(start)}`,
        `DTEND:${toICSDate(end)}`,
        `SUMMARY:${ex.title.replace(/[,;]/g, '')}`,
        ...(ex.venue ? [`LOCATION:${ex.venue.replace(/[,;]/g, '')}`] : []),
        ...(descParts.length ? [`DESCRIPTION:${descParts.join(' | ').replace(/\n/g, ' ')}`] : []),
        'END:VEVENT'
      );
    }

    lines.push('END:VCALENDAR');
    const blob = new Blob([lines.join('\r\n')], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `jee-dates-${new Date().toISOString().slice(0, 10)}.ics`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (Array.isArray(parsed)) {
          setExams(parsed); // legacy backup format: exams only
        } else if (parsed && typeof parsed === 'object') {
          if (Array.isArray(parsed.exams)) setExams(parsed.exams);
          if (Array.isArray(parsed.todos)) setTodos(sanitizeTodos(parsed.todos));
          if (Array.isArray(parsed.sessions)) setSessions(sanitizeSessions(parsed.sessions));
        }
      } catch {
        // ignore
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="app-shell">
      {/* LEFT STICKY EDITORIAL RAIL (Desktop) */}
      {!isMobile && (
      <aside className="app-rail">
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {/* Brand */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
            <span className="serif" style={{ fontSize: '34px', lineHeight: 1, letterSpacing: '-0.03em', color: '#F4F4F5' }}>
              due<span style={{ color: '#FB923C' }}>.</span>
            </span>
            
    </div>

          {/* NEXT UP / SELECTED EXAM FOCUS */}
          {heroExam ? (
            (() => {
              const sameDayExams = upcomingExams.filter((e) => e.date === heroExam.date);
              const meta = getExamMeta(heroExam);
              const cd = getCountdown(heroExam, now);
              const stats = getPortionStats(heroExam);
              const isSelected = Boolean(focusedId && heroExam.id === focusedId);
              const subjectColors: Record<string, string> = {
                physics: '#38BDF8',
                chemistry: '#34D399',
                maths: '#FB923C',
              };
              return (
                <div
                  className="sleek-card"
                  style={{
                    padding: '22px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '18px',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                    <span
                      className="mono"
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '7px',
                        fontSize: '11px',
                        color: '#71717A',
                        letterSpacing: '0.08em',
                        textTransform: 'uppercase',
                      }}
                    >
                      <span
                        className="pulse-dot"
                        style={{
                          width: '6px',
                          height: '6px',
                          borderRadius: '999px',
                          background: meta.color,
                        }}
                      />
                      {isSelected ? 'SELECTED EXAM' : 'NEXT UP'}
                    </span>

                    {sameDayExams.length > 1 && (
                      <div
                        style={{
                          display: 'inline-flex',
                          padding: '2px',
                          borderRadius: '7px',
                          background: 'rgba(255,255,255,0.04)',
                          border: '1px solid rgba(255,255,255,0.08)',
                        }}
                      >
                        {sameDayExams.map((ex, i) => {
                          const active = ex.id === heroExam.id;
                          return (
                            <button
                              key={ex.id}
                              onClick={() => setFocusedId(ex.id)}
                              className="mono"
                              style={{
                                padding: '2px 7px',
                                borderRadius: '5px',
                                border: 'none',
                                fontSize: '10px',
                                fontWeight: active ? 600 : 400,
                                background: active ? 'rgba(255,255,255,0.14)' : 'transparent',
                                color: active ? '#F4F4F5' : '#71717A',
                                cursor: 'pointer',
                              }}
                              title={ex.title}
                            >
                              {ex.time ?? `#${i + 1}`}
                            </button>
                          );
                        })}
    </div>
                    )}

                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      {isSelected && (
                        <button
                          onClick={() => setFocusedId(null)}
                          className="mono"
                          style={{
                            background: 'rgba(255,255,255,0.06)',
                            border: '1px solid rgba(255,255,255,0.12)',
                            borderRadius: '5px',
                            color: '#A1A1AA',
                            fontSize: '10px',
                            padding: '2px 6px',
                            cursor: 'pointer',
                          }}
                        >
                          Reset
                        </button>
                      )}
                      <span
                        style={{
                          background: meta.bg,
                          color: meta.color,
                          border: `1px solid ${meta.border}`,
                          borderRadius: '6px',
                          padding: '2px 8px',
                          fontSize: '11px',
                          fontWeight: 600,
                        }}
                      >
                        {meta.label}
                      </span>
                      
    </div>
                    
    </div>

                  <div>
                    <div
                      className="mono"
                      style={{
                        fontSize: '42px',
                        fontWeight: 600,
                        lineHeight: 1,
                        letterSpacing: '-0.04em',
                        color: '#F4F4F5',
                        marginBottom: '12px',
                      }}
                    >
                      {cd.days}d {String(cd.hours).padStart(2, '0')}h
                      
    </div>

                    <h1
                      className="serif"
                      style={{
                        margin: '0 0 10px 0',
                        fontSize: '28px',
                        lineHeight: 1.12,
                        fontWeight: 400,
                        color: '#F4F4F5',
                      }}
                    >
                      {heroExam.title}
                    </h1>

                    <div
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '6px',
                        fontSize: '12.5px',
                        color: '#A1A1AA',
                      }}
                    >
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '7px' }}>
                        <Clock size={12} color="#71717A" /> {formatReadableDate(heroExam.date)}
                        {heroExam.time && !(heroExam.venue && /\d{2}:\d{2}/.test(heroExam.venue))
                          ? ` · ${heroExam.time}`
                          : ''}
                      </span>
                      {heroExam.venue && (
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '7px' }}>
                          <MapPin size={12} color="#71717A" /> {heroExam.venue}
                        </span>
                      )}
                      {heroExam.targetScore && (
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '7px' }}>
                          <Target size={12} color="#71717A" /> Target {heroExam.targetScore}
                        </span>
                      )}
                      
    </div>
                    
    </div>

                  <div>
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        fontSize: '12px',
                        marginBottom: '8px',
                        color: '#A1A1AA',
                      }}
                    >
                      <span>Syllabus</span>
                      <span className="mono" style={{ color: '#F4F4F5', fontWeight: 500 }}>
                        {stats.done} of {stats.total} ({stats.pct}%)
                      </span>
                      
    </div>
                    <div
                      style={{
                        height: '5px',
                        background: 'rgba(255,255,255,0.06)',
                        borderRadius: '999px',
                        overflow: 'hidden',
                        marginBottom: '12px',
                      }}
                    >
                      <div
                        style={{
                          height: '100%',
                          width: `${stats.pct}%`,
                          background: `linear-gradient(90deg, ${meta.color}, #ECEAE4)`,
                          borderRadius: '999px',
                          transition: 'width 0.35s cubic-bezier(0.22, 1, 0.36, 1)',
                        }}
                      />
                      
    </div>
                    <div style={{ display: 'flex', gap: '10px' }}>
                      {(['physics', 'chemistry', 'maths'] as const)
                        .filter((subj) => (heroExam.portions[subj]?.length ?? 0) > 0)
                        .map((subj) => {
                        const list = heroExam.portions[subj] ?? [];
                        const done = list.filter((c) => c.done).length;
                        const pct = list.length === 0 ? 0 : Math.round((done / list.length) * 100);
                        const color = subjectColors[subj];
                        return (
                          <div key={subj} style={{ flex: 1 }}>
                            <div
                              className="mono"
                              style={{
                                display: 'flex',
                                justifyContent: 'space-between',
                                fontSize: '10.5px',
                                color: '#A1A1AA',
                                marginBottom: '4px',
                              }}
                            >
                              <span style={{ color }}>{subj[0].toUpperCase()}</span>
                              <span>
                                {done}/{list.length}
                              </span>
                              
    </div>
                            <div
                              style={{
                                height: '2px',
                                background: 'rgba(255,255,255,0.08)',
                                borderRadius: '999px',
                                overflow: 'hidden',
                              }}
                            >
                              <div style={{ height: '100%', width: `${pct}%`, background: color }} />
                              
    </div>
                            
    </div>
                        );
                      })}
                      
    </div>
                    
    </div>

                  <button
                    className="sleek-btn"
                    style={{ width: '100%', justifyContent: 'space-between' }}
                    onClick={() => setSelectedId(heroExam.id)}
                  >
                    <span>View syllabus</span>
                    <ArrowUpRight size={14} />
                  </button>
                  {FOCUS_MODE_ENABLED && (
                    <button
                      className="sleek-btn"
                      style={{ width: '100%', justifyContent: 'space-between', marginTop: '8px' }}
                      onClick={() => setFocusModeId(heroExam.id)}
                    >
                      <span>Focus mode</span>
                      <Crosshair size={14} />
                    </button>
                  )}
                  
    </div>
              );
            })()
          ) : (
            <div className="sleek-card" style={{ padding: '24px', color: '#A1A1AA', fontSize: '13px' }}>
              No upcoming exams. Press <span className="mono">N</span> to add one.
              
    </div>
          )}
          
    </div>

        {/* QUICK TASKS */}
        <TasksPanel
          todos={todos}
          onAdd={handleAddTodo}
          onToggle={handleToggleTodo}
          onPin={handlePinTodo}
          onEdit={handleEditTodo}
          onDelete={handleDeleteTodo}
          onClearDone={handleClearDoneTodos}
          compact
        />

        {/* BOTTOM-ANCHORED TELEMETRY & ACTIONS */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <div
            className="mono"
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              fontSize: '11px',
              color: '#71717A',
              padding: '0 4px',
            }}
          >
            <span>{telemetry.upcomingCount} upcoming</span>
            <span>·</span>
            <span>{telemetry.mocksLeft} mocks</span>
            <span>·</span>
            <span>
              {telemetry.doneChapters}/{telemetry.totalChapters} ch
            </span>
            
    </div>

          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              className="sleek-btn sleek-btn-primary"
              style={{ flex: 1 }}
              onClick={() => {
                setEditingExam(null);
                setFormOpen(true);
              }}
            >
              <Plus size={14} /> New Entry
            </button>
            <button
              className="sleek-btn"
              onClick={() => setReviewOpen(true)}
              title="Evening Review"
              style={{ padding: '8px 10px', fontSize: '12px' }}
            >
              Review
            </button>
            <button
              className="sleek-btn"
              onClick={() => setSettingsOpen(true)}
              title="Settings (Sync, Export, Import)"
              style={{ position: 'relative', padding: '8px 12px' }}
            >
              <Settings size={15} />
              {syncStatus !== 'off' && (
                <span
                  style={{
                    position: 'absolute',
                    top: '6px',
                    right: '6px',
                    width: '6px',
                    height: '6px',
                    borderRadius: '999px',
                    background:
                      syncStatus === 'synced'
                        ? '#34D399'
                        : syncStatus === 'error'
                        ? '#F87171'
                        : '#38BDF8',
                  }}
                />
              )}
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json"
              style={{ display: 'none' }}
              onChange={handleImport}
            />
            
    </div>
          
    </div>
      </aside>
      )}

      {/* RIGHT CHRONOLOGICAL TIMELINE (SCROLLABLE) */}
      <main className="app-main" style={isMobile ? { paddingBottom: 'calc(88px + env(safe-area-inset-bottom))' } : undefined}>
        {/* MOBILE SLIM HEADER + COLLAPSIBLE NEXT UP TICKER */}
        {isMobile && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginBottom: '14px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'inline-flex', alignItems: 'baseline', gap: '8px' }}>
                <span className="serif" style={{ fontSize: '30px', lineHeight: 1, letterSpacing: '-0.03em', color: '#F4F4F5' }}>
                  due<span style={{ color: '#FB923C' }}>.</span>
                </span>
                <span className="mono" style={{ fontSize: '10px', color: '#71717A', letterSpacing: '0.08em' }}>
                  26–27
                </span>
                
    </div>
              <button
                className="sleek-btn"
                onClick={() => setSettingsOpen(true)}
                aria-label="Settings"
                style={{ position: 'relative', padding: '7px 10px' }}
              >
                <Settings size={15} />
                {syncStatus !== 'off' && (
                  <span
                    style={{
                      position: 'absolute',
                      top: '5px',
                      right: '5px',
                      width: '6px',
                      height: '6px',
                      borderRadius: '999px',
                      background:
                        syncStatus === 'synced'
                          ? '#34D399'
                          : syncStatus === 'error'
                          ? '#F87171'
                          : '#38BDF8',
                    }}
                  />
                )}
              </button>
              
    </div>

            {heroExam && (
              <div
                className="sleek-card"
                onClick={() => setNextUpExpanded((v) => !v)}
                style={{ padding: '10px 14px', cursor: 'pointer' }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                    <span
                      className="pulse-dot"
                      style={{
                        width: '6px',
                        height: '6px',
                        borderRadius: '999px',
                        background: getExamMeta(heroExam).color,
                        flexShrink: 0,
                      }}
                    />
                    <span className="mono" style={{ fontSize: '12px', fontWeight: 600, color: '#F4F4F5', flexShrink: 0 }}>
                      {getCountdown(heroExam, now).days}d {String(getCountdown(heroExam, now).hours).padStart(2, '0')}h
                    </span>
                    <span
                      style={{
                        fontSize: '12.5px',
                        color: '#A1A1AA',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      · {heroExam.title}
                    </span>
                    
    </div>
                  <span className="mono" style={{ fontSize: '10px', color: '#71717A', flexShrink: 0 }}>
                    {nextUpExpanded ? 'HIDE' : 'OPEN'}
                  </span>
                  
    </div>

                {nextUpExpanded && (
                  <div
                    style={{ marginTop: '12px', paddingTop: '12px', borderTop: '1px solid rgba(255,255,255,0.06)' }}
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div style={{ fontSize: '12px', color: '#A1A1AA', marginBottom: '8px' }}>
                      {formatReadableDate(heroExam.date)}
                      {heroExam.venue ? ` · ${heroExam.venue}` : ''}
                      
    </div>
                    <button
                      className="sleek-btn"
                      style={{ width: '100%', justifyContent: 'space-between' }}
                      onClick={() => setSelectedId(heroExam.id)}
                    >
                      <span>Inspect portions</span>
                      <ArrowUpRight size={14} />
                    </button>
                    {FOCUS_MODE_ENABLED && (
                      <button
                        className="sleek-btn"
                        style={{ width: '100%', justifyContent: 'space-between', marginTop: '8px' }}
                        onClick={() => setFocusModeId(heroExam.id)}
                      >
                        <span>Focus mode</span>
                        <Crosshair size={14} />
                      </button>
                    )}
                    
    </div>
                )}
                
    </div>
            )}
            
    </div>
        )}
        {/* TOP COMMAND STRIP (Desktop) */}
        {!isMobile && (
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
            paddingBottom: '14px',
            marginBottom: '16px',
            borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <span style={{ fontSize: '13.5px', fontWeight: 600, color: '#F4F4F5' }}>
              {now.toLocaleDateString('en-US', {
                weekday: 'short',
                month: 'short',
                day: 'numeric',
              })}
            </span>
            <span
              style={{
                fontSize: '11.5px',
                fontWeight: 500,
                padding: '2px 8px',
                borderRadius: '999px',
                background: 'rgba(251, 146, 60, 0.12)',
                color: '#FB923C',
                border: '1px solid rgba(251, 146, 60, 0.25)',
              }}
            >
              {upcomingExams.filter((e) => getCountdown(e, now).days <= 7).length} this week
            </span>
            
    </div>

          <div
            style={{
              display: 'inline-flex',
              padding: '2px',
              borderRadius: '8px',
              background: 'rgba(18, 20, 24, 0.55)',
              border: '1px solid var(--border)',
            }}
          >
            {(['timeline', 'calendar', 'plan', 'scores'] as const).map((mode) => (
              <button
                key={mode}
                onClick={() => setViewMode(mode)}
                style={{
                  padding: '5px 11px',
                  fontSize: '12px',
                  fontWeight: viewMode === mode ? 600 : 400,
                  borderRadius: '6px',
                  border: 'none',
                  background: viewMode === mode ? 'rgba(255,255,255,0.12)' : 'transparent',
                  color: viewMode === mode ? '#F4F4F5' : '#A1A1AA',
                  cursor: 'pointer',
                  textTransform: 'capitalize',
                }}
              >
                {mode}
              </button>
            ))}
            
    </div>
          
    </div>
        )}

        {/* MOBILE TASKS VIEW */}
        {isMobile && mobileTab === 'tasks' ? (
          <TasksPanel
            todos={todos}
            onAdd={handleAddTodo}
            onToggle={handleToggleTodo}
            onPin={handlePinTodo}
            onEdit={handleEditTodo}
            onDelete={handleDeleteTodo}
            onClearDone={handleClearDoneTodos}
          />
        ) : (
        <>

        {/* Filter & Search Bar */}
        {!(isMobile ? mobileTab === 'plan' || mobileTab === 'scores' : viewMode === 'plan' || viewMode === 'scores') && (
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
            marginBottom: '22px',
          }}
        >
          <div
            className="no-scrollbar"
            style={{
              display: isMobile ? 'flex' : 'inline-flex',
              width: isMobile ? '100%' : undefined,
              flexWrap: isMobile ? 'nowrap' : 'wrap',
              overflowX: isMobile ? 'auto' : undefined,
              gap: '2px',
              padding: '3px',
              borderRadius: '10px',
              background: 'rgba(18, 20, 24, 0.55)',
              backdropFilter: 'blur(16px)',
              border: '1px solid var(--border)',
            }}
          >
            {CATEGORIES.map((cat) => {
              const active = filter === cat;
              const count = categoryCounts[cat];
              return (
                <button
                  key={cat}
                  onClick={() => setFilter(cat)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px',
                    padding: isMobile ? '8px 12px' : '6px 10px',
                    fontSize: '12.5px',
                    whiteSpace: 'nowrap',
                    flexShrink: 0,
                    fontWeight: active ? 600 : 400,
                    borderRadius: '7px',
                    border: '1px solid transparent',
                    background: active ? 'rgba(255, 255, 255, 0.12)' : 'transparent',
                    color: active ? '#F4F4F5' : '#A1A1AA',
                    opacity: count === 0 && !showPast && !active ? 0.55 : 1,
                    cursor: 'pointer',
                    transition: 'all 0.14s ease',
                  }}
                >
                  <span>{cat === 'ALL' ? 'All' : CATEGORY_META[cat].label}</span>
                  <span className="mono" style={{ fontSize: '10.5px', color: active ? '#F4F4F5' : '#71717A' }}>
                    {count}
                  </span>
                </button>
              );
            })}
            
    </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flex: '1 1 240px', maxWidth: '340px' }}>
            <div style={{ position: 'relative', flex: 1 }}>
              <Search
                size={13}
                color="#71717A"
                style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)' }}
              />
              <input
                ref={searchRef}
                className="sleek-input"
                style={{
                  paddingLeft: '30px',
                  paddingRight: '32px',
                  paddingTop: '6px',
                  paddingBottom: '6px',
                  fontSize: '12.5px',
                  background: 'rgba(0, 0, 0, 0.25)',
                  boxShadow: 'inset 0 1px 2px rgba(0, 0, 0, 0.3)',
                }}
                placeholder="Search exams or chapters"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              {!isMobile && (
                <kbd
                  className="mono"
                  style={{
                    position: 'absolute',
                    right: '8px',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    fontSize: '10px',
                    color: '#71717A',
                    border: '1px solid rgba(255,255,255,0.15)',
                    borderBottomWidth: '2px',
                    borderRadius: '4px',
                    padding: '1px 5px',
                    pointerEvents: 'none',
                  }}
                >
                  /
                </kbd>
              )}
              
    </div>

            <button
              className="sleek-btn"
              style={{
                padding: '6px 10px',
                fontSize: '12px',
                color: showPast ? 'var(--ink)' : 'var(--ink-muted)',
              }}
              onClick={() => setShowPast((v) => !v)}
            >
              Past
            </button>
            
    </div>
          
    </div>
        )}

        {/* Month-Grouped Agenda, Plan View, Calendar View, or Scores View */}
        {(isMobile ? mobileTab === 'scores' : viewMode === 'scores') ? (
          <Suspense fallback={null}>
            <ScoreTrendView exams={exams} onSelectExam={(id) => setSelectedId(id)} />
          </Suspense>
        ) : (isMobile ? mobileTab === 'plan' : viewMode === 'plan') ? (
          <Suspense fallback={null}>
            <PlanView
              exams={exams}
              now={now}
              sessions={sessions}
              activeSession={activeSession}
              selectedExamIds={validSelectedPlanExamIds}
              onChangeSelectedExamIds={setSelectedPlanExamIds}
              onMoveChapter={handleMoveChapter}
              onAutoDistribute={handleAutoDistribute}
              onClearExamPlan={handleClearExamPlan}
              onMoveCarryOverToToday={handleMoveCarryOverToToday}
              onSetChapterStage={handleSetStageByKey}
              onStartSession={handleStartSession}
              onOpenExam={(examId) => setSelectedId(examId)}
            />
          </Suspense>
        ) : (isMobile ? mobileTab === 'calendar' : viewMode === 'calendar') ? (
          <Suspense fallback={null}>
            <CalendarView
              exams={filteredExams}
              now={now}
              onSelectExam={(id) => setSelectedId(id)}
              onAddOnDate={(dateStr) => {
                setEditingExam(null);
                setPrefillDate(dateStr);
                setFormOpen(true);
              }}
            />
            {reviewOpen && (
          <EveningReviewModal
            exams={upcomingExams}
            todos={todos}
            now={now}
            sessions={sessions}
            onClearDoneTodos={handleClearDoneTodos}
            onSelectExam={(id) => setSelectedId(id)}
            onClose={() => setReviewOpen(false)}
          />
        )}

      </Suspense>
        ) : groupedByMonth.length === 0 ? (
          <div
            className="sleek-card"
            style={{
              padding: '48px',
              textAlign: 'center',
              color: '#A1A1AA',
              fontSize: '13.5px',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: '12px',
            }}
          >
            <span>No matching exams or deadlines.</span>
            {(filter !== 'ALL' || search.trim() !== '') && (
              <button
                className="sleek-btn"
                onClick={() => {
                  setFilter('ALL');
                  setSearch('');
                }}
              >
                Clear filters
              </button>
            )}
            
    </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '26px' }}>
            {groupedByMonth.map((group) => (
              <section key={group.month}>
                <div
                  className="mono"
                  style={{
                    fontSize: '11px',
                    fontWeight: 500,
                    letterSpacing: '0.08em',
                    color: 'var(--ink-muted)',
                    marginBottom: '10px',
                    paddingLeft: '4px',
                  }}
                >
                  {group.month}
                  
    </div>

                <div style={{ borderTop: '1px solid rgba(255,255,255,0.06)' }}>
                  {group.items.map((exam, idx) => {
                    const isSameDayAsPrev = idx > 0 && group.items[idx - 1].date === exam.date;
                    const isSameDayAsNext =
                      idx < group.items.length - 1 && group.items[idx + 1].date === exam.date;
                    const isKeyboardFocused =
                      activeIndex >= 0 && filteredExams[activeIndex]?.id === exam.id;

                    return (
                      <ExamCard
                        key={exam.id}
                        exam={exam}
                        now={now}
                        isMobile={isMobile}
                        isKeyboardFocused={isKeyboardFocused}
                        isSameDayAsPrev={isSameDayAsPrev}
                        isSameDayAsNext={isSameDayAsNext}
                        onOpen={() => setSelectedId(exam.id)}
                        onSetStage={(subject, chapterId, stage) =>
                          handleSetChapterStage(exam.id, subject, chapterId, stage)
                        }
                      />
                    );

                  })}
                  
    </div>
              </section>
            ))}
            
    </div>
        )}
        </>
        )}
      </main>

      {/* MOBILE FLOATING GLASS PILL + QUICK ADD ORB */}
      {isMobile && (
        <>
          <div
            aria-hidden="true"
            style={{
              position: 'fixed',
              left: 0,
              right: 0,
              bottom: 0,
              height: '104px',
              zIndex: 35,
              pointerEvents: 'none',
              background: 'linear-gradient(to top, rgba(5, 5, 6, 0.98) 45%, transparent)',
            }}
          />
          <div
            style={{
              position: 'fixed',
              bottom: 'calc(18px + env(safe-area-inset-bottom))',
              left: '14px',
              maxWidth: 'calc(100vw - 86px)',
              zIndex: 40,
              display: 'inline-flex',
              padding: '4px',
              borderRadius: '999px',
              background: 'rgba(14, 15, 19, 0.85)',
              backdropFilter: 'blur(16px)',
              border: '1px solid rgba(255, 255, 255, 0.14)',
              boxShadow: '0 12px 32px rgba(0, 0, 0, 0.6)',
              gap: '2px',
            }}
          >
            {(
              [
                { id: 'exams', label: 'Exams' },
                { id: 'calendar', label: 'Cal' },
                { id: 'plan', label: 'Plan' },
                { id: 'tasks', label: 'Tasks' },
                { id: 'scores', label: 'Scores' },
              ] as const
            ).map((tab) => {
              const active = mobileTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setMobileTab(tab.id)}
                  style={{
                    padding: '10px 11px',
                    borderRadius: '999px',
                    border: 'none',
                    fontSize: '12.5px',
                    fontWeight: active ? 600 : 400,
                    background: active ? 'rgba(255, 255, 255, 0.14)' : 'transparent',
                    color: active ? '#F4F4F5' : '#A1A1AA',
                    cursor: 'pointer',
                  }}
                >
                  {tab.label}
                </button>
              );
            })}
            
    </div>

          <button
            onClick={() => {
              setEditingExam(null);
              setFormOpen(true);
            }}
            aria-label="New Entry"
            style={{
              position: 'fixed',
              bottom: 'calc(18px + env(safe-area-inset-bottom))',
              right: '16px',
              zIndex: 40,
              width: '44px',
              height: '44px',
              borderRadius: '999px',
              border: '1px solid rgba(255, 255, 255, 0.2)',
              background: 'rgba(255, 255, 255, 0.12)',
              backdropFilter: 'blur(16px)',
              color: '#F4F4F5',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 12px 32px rgba(0, 0, 0, 0.6)',
              cursor: 'pointer',
            }}
          >
            <Plus size={18} />
          </button>
        </>
      )}

      <Suspense fallback={null}>
        {FOCUS_MODE_ENABLED && focusExam && (
          <FocusMode
            exam={focusExam}
            onClose={() => setFocusModeId(null)}
            onSetStage={handleSetChapterStage}
          />
        )}

        {selectedExam && (
          <ExamDetailModal
            exam={selectedExam}
            now={now}
            onClose={() => setSelectedId(null)}
            onSetStage={handleSetChapterStage}
            onUpdateChapter={handleUpdateChapter}
            onAddChapter={handleAddChapter}
            onRemoveChapter={handleRemoveChapter}
            onEdit={(ex) => {
              setSelectedId(null);
              setEditingExam(ex);
              setFormOpen(true);
            }}
            onDelete={handleDeleteExam}
            onSaveResult={handleSaveResult}
            onFocus={
              FOCUS_MODE_ENABLED
                ? (ex) => {
                    setSelectedId(null);
                    setFocusModeId(ex.id);
                  }
                : undefined
            }
          />
        )}

        {formOpen && (
          <ExamFormModal
            initial={
              editingExam ??
              (prefillDate
                ? ({
                    id: '',
                    title: '',
                    category: 'MOCK',
                    date: prefillDate,
                    time: '09:00',
                    portions: { physics: [], chemistry: [], maths: [] },
                  } as ExamEntry)
                : null)
            }
            onClose={() => {
              setFormOpen(false);
              setEditingExam(null);
              setPrefillDate(null);
            }}
            onSave={(entry) => {
              const finalEntry = entry.id ? entry : { ...entry, id: `exam-${Date.now().toString(36)}` };
              handleSaveExam(finalEntry);
              setPrefillDate(null);
            }}
          />
        )}
        {settingsOpen && (
          <SettingsModal
            syncUrl={syncUrl}
            syncKey={syncKey}
            syncStatus={syncStatus}
            onChangeSyncUrl={(v) => {
              setSyncUrl(v);
              localStorage.setItem('jee_sync_url', v);
            }}
            onChangeSyncKey={(v) => {
              setSyncKey(v);
              localStorage.setItem('jee_sync_key', v);
            }}
            onExportJSON={handleExport}
            onImportJSON={() => fileInputRef.current?.click()}
            onExportICS={handleExportICS}
            onResetDefaults={() => {
              setExams(SEED_EXAMS);
              setSettingsOpen(false);
            }}
            onClose={() => setSettingsOpen(false)}
          />
        )}
        {reviewOpen && (
          <EveningReviewModal
            exams={upcomingExams}
            todos={todos}
            now={now}
            sessions={sessions}
            onClearDoneTodos={handleClearDoneTodos}
            onSelectExam={(id) => setSelectedId(id)}
            onClose={() => setReviewOpen(false)}
          />
        )}

      </Suspense>

      {activeSession && (
        <Suspense fallback={null}>
          <SessionBar
            active={activeSession}
            onTogglePause={handleTogglePauseSession}
            onChangeMode={handleChangeSessionMode}
            onFinish={handleFinishSession}
          />
        </Suspense>
      )}
      

      {toast && (
        <div
          className="view-fade mono"
          style={{
            position: 'fixed',
            bottom: isMobile ? 'calc(76px + env(safe-area-inset-bottom))' : '22px',
            right: '22px',
            zIndex: 90,
            padding: '8px 14px',
            borderRadius: '8px',
            background: 'rgba(18, 20, 24, 0.94)',
            border: '1px solid rgba(255, 255, 255, 0.14)',
            color: '#F4F4F5',
            fontSize: '12px',
            boxShadow: '0 12px 32px rgba(0,0,0,0.5)',
          }}
        >
          {toast}
        </div>
      )}
    </div>
  );
}

export default App;
