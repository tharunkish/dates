import type {
  ChapterConfidence,
  ChapterItem,
  ChapterStage,
  ExamCategory,
  ExamEntry,
  SubjectKey,
} from '../types';
import {
  SUBJECT_ORDER,
  getChapterStage,
  getCountdown,
  getExamDateTime,
  nextStage,
  withChapterStage,
} from './examUtils';

export function normalizeChapterName(name: string): string {
  return name.trim().replace(/\s+/g, ' ').toLowerCase();
}

export function getChapterKey(subject: SubjectKey, name: string): string {
  return `${subject}:${normalizeChapterName(name)}`;
}

const STAGE_RANK: Record<ChapterStage, number> = {
  none: 0,
  theory: 1,
  practice: 2,
  revised: 3,
};

const CONFIDENCE_RANK: Record<ChapterConfidence, number> = {
  weak: 0,
  okay: 1,
  strong: 2,
};

function isFullSyllabus(name: string): boolean {
  return normalizeChapterName(name) === 'full syllabus';
}

function calendarDayDiff(from: Date, to: Date): number {
  const fromMidnight = new Date(from.getFullYear(), from.getMonth(), from.getDate()).getTime();
  const toMidnight = new Date(to.getFullYear(), to.getMonth(), to.getDate()).getTime();
  return Math.round((toMidnight - fromMidnight) / (1000 * 60 * 60 * 24));
}

function formatLocalDate(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export interface MasterChapterOccurrence {
  examId: string;
  subject: SubjectKey;
  chapterId: string;
}

export interface MasterChapterExamRef {
  examId: string;
  examTitle: string;
  daysUntil: number;
  date: string;
}

export interface MasterChapter {
  chapterKey: string;
  chapterName: string;
  subject: SubjectKey;
  stage: ChapterStage;
  weak: boolean;
  flagged: boolean;
  confidence?: ChapterConfidence;
  occurrences: MasterChapterOccurrence[];
  /** Earliest upcoming occurrence, if any. Chapters without one are excluded from plan scheduling. */
  nextExam?: MasterChapterExamRef;
}

export function getMasterChapters(exams: ExamEntry[], now: Date = new Date()): MasterChapter[] {
  const byKey = new Map<string, MasterChapter>();
  const upcomingByKey = new Map<string, Array<{ exam: ExamEntry; daysUntil: number }>>();

  for (const exam of exams) {
    if (exam.category === 'DEADLINE') continue;
    const isPast = getCountdown(exam, now).isPast;

    for (const subject of SUBJECT_ORDER) {
      const list = exam.portions[subject] ?? [];
      for (const chapter of list) {
        if (isFullSyllabus(chapter.name)) continue;
        const key = getChapterKey(subject, chapter.name);
        const stage = getChapterStage(chapter);

        let master = byKey.get(key);
        if (!master) {
          master = {
            chapterKey: key,
            chapterName: chapter.name,
            subject,
            stage,
            weak: false,
            flagged: false,
            occurrences: [],
          };
          byKey.set(key, master);
        }

        if (STAGE_RANK[stage] > STAGE_RANK[master.stage]) {
          master.stage = stage;
        }
        if (chapter.confidence === 'weak') master.weak = true;
        if (chapter.flagged === true) master.flagged = true;
        if (chapter.confidence) {
          if (
            !master.confidence ||
            CONFIDENCE_RANK[chapter.confidence] < CONFIDENCE_RANK[master.confidence]
          ) {
            master.confidence = chapter.confidence;
          }
        }

        master.occurrences.push({
          examId: exam.id,
          subject,
          chapterId: chapter.id,
        });

        if (!isPast) {
          const daysUntil = calendarDayDiff(now, getExamDateTime(exam));
          const bucket = upcomingByKey.get(key) ?? [];
          bucket.push({ exam, daysUntil });
          upcomingByKey.set(key, bucket);
        }
      }
    }
  }

  for (const master of byKey.values()) {
    const upcoming = upcomingByKey.get(master.chapterKey);
    if (!upcoming || upcoming.length === 0) continue;
    upcoming.sort((a, b) => getExamDateTime(a.exam).getTime() - getExamDateTime(b.exam).getTime());
    const earliest = upcoming[0];
    master.nextExam = {
      examId: earliest.exam.id,
      examTitle: earliest.exam.title,
      daysUntil: earliest.daysUntil,
      date: earliest.exam.date,
    };
  }

  return [...byKey.values()];
}

export function setStageForChapterKey(
  exams: ExamEntry[],
  chapterKey: string,
  stage: ChapterStage,
  now: number = Date.now()
): ExamEntry[] {
  let anyExamChanged = false;

  const nextExams = exams.map((exam) => {
    let examChanged = false;
    const nextPortions = { ...exam.portions } as ExamEntry['portions'];

    for (const subject of SUBJECT_ORDER) {
      const list = exam.portions[subject] ?? [];
      let subjectChanged = false;
      const nextList = list.map((chapter: ChapterItem) => {
        if (getChapterKey(subject, chapter.name) !== chapterKey) return chapter;
        const updated = withChapterStage(chapter, stage, now);
        if (updated !== chapter) subjectChanged = true;
        return updated;
      });
      if (subjectChanged) {
        examChanged = true;
        nextPortions[subject] = nextList;
      }
    }

    if (!examChanged) return exam;
    anyExamChanged = true;
    return { ...exam, portions: nextPortions };
  });

  return anyExamChanged ? nextExams : exams;
}

export interface PlanTask {
  id: string; // `${chapterKey}@${targetStage}`
  chapterKey: string;
  chapterName: string;
  subject: SubjectKey;
  targetStage: ChapterStage; // theory | practice | revised
  examId: string;
  examTitle: string;
  daysUntilExam: number;
  reason: 'flagged' | 'weak' | 'normal';
}

export interface PlanDay {
  date: string; // YYYY-MM-DD local
  offset: number; // 0 = today
  tasks: PlanTask[];
  exams: Array<{ id: string; title: string; category: ExamCategory; time?: string }>;
}

export interface StudyPlan {
  days: PlanDay[]; // offsets 0..13 (today + next 13 days)
  atRisk: PlanTask[];
  remainingChapters: number; // master chapters not revised
  totalRemainingSteps: number;
  scheduledCount: number; // tasks placed within shown 14 days
  laterCount: number; // placed after day 13
  nextExam?: { id: string; title: string; date: string; daysUntil: number };
}

interface PendingChapter {
  master: MasterChapter;
  projectedStage: ChapterStage;
  eligibleDay: number;
}

export function generateStudyPlan(
  exams: ExamEntry[],
  now: Date = new Date(),
  tasksPerDay: number = 3
): StudyPlan {
  const perDay = Math.max(1, Math.floor(tasksPerDay) || 1);
  const masters = getMasterChapters(exams, now);

  const upcomingMasters = masters.filter((m) => m.nextExam !== undefined);
  const remainingChapters = upcomingMasters.filter((m) => m.stage !== 'revised').length;

  // nextExam overall: earliest upcoming exam (DEADLINE excluded, consistent with master chapters).
  const upcomingExams = exams
    .filter((e) => e.category !== 'DEADLINE' && !getCountdown(e, now).isPast)
    .sort((a, b) => getExamDateTime(a).getTime() - getExamDateTime(b).getTime());
  const nextExamEntry = upcomingExams[0];
  const nextExam = nextExamEntry
    ? {
        id: nextExamEntry.id,
        title: nextExamEntry.title,
        date: nextExamEntry.date,
        daysUntil: calendarDayDiff(now, getExamDateTime(nextExamEntry)),
      }
    : undefined;

  // Build pending list from chapters that still have remaining steps.
  let pending: PendingChapter[] = upcomingMasters
    .filter((m) => m.stage !== 'revised')
    .map((m) => ({ master: m, projectedStage: m.stage, eligibleDay: 0 }));

  const totalRemainingSteps = pending.reduce(
    (sum, p) =>
      sum +
      (STAGE_RANK.revised - STAGE_RANK[p.projectedStage]),
    0
  );

  // Day buckets for offsets 0..90 (we only output 0..13, but need full sim for atRisk/later).
  const allDays: PlanDay[] = [];
  for (let offset = 0; offset <= 90; offset += 1) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    d.setDate(d.getDate() + offset);
    const dateStr = formatLocalDate(d);
    const dayExams = exams
      .filter((e) => e.date === dateStr)
      .map((e) => ({
        id: e.id,
        title: e.title,
        category: e.category,
        ...(e.time ? { time: e.time } : {}),
      }));
    allDays.push({ date: dateStr, offset, tasks: [], exams: dayExams });
  }

  const atRisk: PlanTask[] = [];
  let scheduledCount = 0;
  let laterCount = 0;

  const makeTask = (p: PendingChapter, targetStage: ChapterStage): PlanTask => {
    const daysUntilExam = p.master.nextExam?.daysUntil ?? 0;
    const reason: PlanTask['reason'] = p.master.flagged
      ? 'flagged'
      : p.master.weak
        ? 'weak'
        : 'normal';
    return {
      id: `${p.master.chapterKey}@${targetStage}`,
      chapterKey: p.master.chapterKey,
      chapterName: p.master.chapterName,
      subject: p.master.subject,
      targetStage,
      examId: p.master.nextExam?.examId ?? '',
      examTitle: p.master.nextExam?.examTitle ?? '',
      daysUntilExam,
      reason,
    };
  };

  const subjectRank = (s: SubjectKey) => SUBJECT_ORDER.indexOf(s);

  for (let day = 0; day <= 90 && pending.length > 0; day += 1) {
    // 1. Move overdue chapters to atRisk (prep days over).
    const stillPending: PendingChapter[] = [];
    for (const p of pending) {
      const daysUntilExam = p.master.nextExam?.daysUntil ?? 0;
      if (daysUntilExam <= day) {
        // Emit all remaining projected steps as at-risk tasks.
        let proj = p.projectedStage;
        // eslint-disable-next-line no-constant-condition
        while (true) {
          const target = nextStage(proj);
          if (!target) break;
          atRisk.push(makeTask(p, target));
          proj = target;
        }
      } else {
        stillPending.push(p);
      }
    }
    pending = stillPending;
    if (pending.length === 0) break;

    // 2. Candidates eligible today (or earlier), sorted EDF -> attention -> subject -> name.
    const candidates = pending
      .filter((p) => p.eligibleDay <= day)
      .sort((a, b) => {
        const aDays = a.master.nextExam?.daysUntil ?? Number.MAX_SAFE_INTEGER;
        const bDays = b.master.nextExam?.daysUntil ?? Number.MAX_SAFE_INTEGER;
        if (aDays !== bDays) return aDays - bDays;
        const aAttention = a.master.flagged || a.master.weak ? 0 : 1;
        const bAttention = b.master.flagged || b.master.weak ? 0 : 1;
        if (aAttention !== bAttention) return aAttention - bAttention;
        const subjDiff = subjectRank(a.master.subject) - subjectRank(b.master.subject);
        if (subjDiff !== 0) return subjDiff;
        return a.master.chapterName.localeCompare(b.master.chapterName);
      });

    // 3. Take up to perDay distinct chapters.
    const chosen = candidates.slice(0, perDay);
    for (const p of chosen) {
      const target = nextStage(p.projectedStage);
      if (!target) continue;
      const task = makeTask(p, target);
      allDays[day].tasks.push(task);
      if (day <= 13) scheduledCount += 1;
      else laterCount += 1;
      p.projectedStage = target;
      p.eligibleDay = day + 1;
    }

    // Remove chapters that have reached 'revised' from pending.
    pending = pending.filter((p) => p.projectedStage !== 'revised');
  }

  // After loop: any still-pending (cap reached) -> atRisk.
  for (const p of pending) {
    let proj = p.projectedStage;
    while (true) {
      const target = nextStage(proj);
      if (!target) break;
      atRisk.push(makeTask(p, target));
      proj = target;
    }
  }

  return {
    days: allDays.slice(0, 14),
    atRisk,
    remainingChapters,
    totalRemainingSteps,
    scheduledCount,
    laterCount,
    ...(nextExam ? { nextExam } : {}),
  };
}

export interface PlannerItem {
  examId: string;
  examTitle: string;
  examCategory: ExamCategory;
  examDate: string;
  subject: SubjectKey;
  chapterId: string;
  chapterName: string;
  chapterKey: string;
  stage: ChapterStage;
  weak: boolean;
  flagged: boolean;
  plannedDate?: string;
  planOrder?: number;
  isDraft?: boolean;
}

export interface PlannerDay {
  date: string; // YYYY-MM-DD local
  offset: number; // 0 = today
  items: PlannerItem[];
  exams: Array<{ id: string; title: string; category: ExamCategory; time?: string }>;
}

export interface ExamPlanResult {
  days: PlannerDay[]; // Today (offset 0) through max(today+6, latest selected exam date), capped at 60 days
  carryOver: PlannerItem[]; // incomplete chapters with plannedDate < todayStr
  unscheduled: PlannerItem[]; // chapters with no plannedDate (only when exam has explicit plan, not auto-draft)
  hasDraftExams: boolean; // true if any selected exam had no saved plannedDate and is showing an auto-spread draft
  totalChapters: number;
  revisedChapters: number;
}

export function getPlannerStartOffset(now: Date = new Date()): number {
  return now.getHours() >= 15 ? 1 : 0;
}

export function getPlannerStartDate(now: Date = new Date()): string {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  d.setDate(d.getDate() + getPlannerStartOffset(now));
  return formatLocalDate(d);
}

function parseLocalDate(dateStr: string): Date | null {
  const d = new Date(`${dateStr}T00:00:00`);
  return Number.isNaN(d.getTime()) ? null : d;
}

function subjectOrderIndex(subject: SubjectKey): number {
  return SUBJECT_ORDER.indexOf(subject);
}

function hasPlannedDate(chapter: ChapterItem): boolean {
  return typeof chapter.plannedDate === 'string' && chapter.plannedDate.length > 0;
}

function hasSavedPlan(exam: ExamEntry): boolean {
  for (const subject of SUBJECT_ORDER) {
    const list = exam.portions[subject] ?? [];
    for (const chapter of list) {
      if (isFullSyllabus(chapter.name)) continue;
      if (hasPlannedDate(chapter)) return true;
    }
  }
  return false;
}

interface AutoSpreadAssignment {
  plannedDate: string;
  planOrder: number;
}

interface SpreadCandidate {
  subject: SubjectKey;
  chapter: ChapterItem;
  originalIndex: number;
}

interface DayChapterEntry {
  subject: SubjectKey;
  chapter: ChapterItem;
}

function computeAutoSpreadAssignments(
  exam: ExamEntry,
  now: Date
): Map<ChapterItem, AutoSpreadAssignment> {
  const bySubject = new Map<SubjectKey, SpreadCandidate[]>();
  for (const subject of SUBJECT_ORDER) bySubject.set(subject, []);

  for (const subject of SUBJECT_ORDER) {
    const list = exam.portions[subject] ?? [];
    const bucket = bySubject.get(subject);
    if (!bucket) continue;
    list.forEach((chapter, originalIndex) => {
      if (isFullSyllabus(chapter.name)) return;
      if (getChapterStage(chapter) === 'revised') return;
      bucket.push({ subject, chapter, originalIndex });
    });
    bucket.sort((a, b) => {
      const aFlagged = a.chapter.flagged === true ? 0 : 1;
      const bFlagged = b.chapter.flagged === true ? 0 : 1;
      if (aFlagged !== bFlagged) return aFlagged - bFlagged;
      const aWeak = a.chapter.confidence === 'weak' ? 0 : 1;
      const bWeak = b.chapter.confidence === 'weak' ? 0 : 1;
      if (aWeak !== bWeak) return aWeak - bWeak;
      return a.originalIndex - b.originalIndex;
    });
  }

  const sequence: SpreadCandidate[] = [];
  const pointers = new Map<SubjectKey, number>();
  for (const subject of SUBJECT_ORDER) pointers.set(subject, 0);
  let added = true;
  while (added) {
    added = false;
    for (const subject of SUBJECT_ORDER) {
      const bucket = bySubject.get(subject);
      if (!bucket) continue;
      const index = pointers.get(subject) ?? 0;
      if (index < bucket.length) {
        const candidate = bucket[index];
        if (candidate) sequence.push(candidate);
        pointers.set(subject, index + 1);
        added = true;
      }
    }
  }

  const todayStr = formatLocalDate(now);
  const startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  startDate.setDate(startDate.getDate() + getPlannerStartOffset(now));
  const examDate = parseLocalDate(exam.date);
  const availableDays = examDate ? calendarDayDiff(startDate, examDate) : 0;

  let dayDates: string[];
  if (availableDays <= 0) {
    dayDates = [todayStr];
  } else {
    dayDates = [];
    for (let offset = 0; offset < availableDays; offset += 1) {
      const d = new Date(startDate);
      d.setDate(d.getDate() + offset);
      dayDates.push(formatLocalDate(d));
    }
  }

  const assignments = new Map<ChapterItem, AutoSpreadAssignment>();
  const total = sequence.length;
  const dayCount = dayDates.length;
  const baseSize = Math.floor(total / dayCount);
  const remainder = total % dayCount;
  let cursor = 0;
  for (let dayIndex = 0; dayIndex < dayCount; dayIndex += 1) {
    const size = baseSize + (dayIndex < remainder ? 1 : 0);
    const plannedDate = dayDates[dayIndex];
    if (plannedDate === undefined) continue;
    for (let i = 0; i < size; i += 1) {
      const candidate = sequence[cursor];
      cursor += 1;
      if (!candidate) continue;
      assignments.set(candidate.chapter, { plannedDate, planOrder: i });
    }
  }
  return assignments;
}

function toPlannerItem(
  exam: ExamEntry,
  subject: SubjectKey,
  chapter: ChapterItem,
  plannedDate: string | undefined,
  planOrder: number | undefined,
  isDraft?: boolean
): PlannerItem {
  const item: PlannerItem = {
    examId: exam.id,
    examTitle: exam.title,
    examCategory: exam.category,
    examDate: exam.date,
    subject,
    chapterId: chapter.id,
    chapterName: chapter.name,
    chapterKey: getChapterKey(subject, chapter.name),
    stage: getChapterStage(chapter),
    weak: chapter.confidence === 'weak',
    flagged: chapter.flagged === true,
  };
  if (plannedDate !== undefined) item.plannedDate = plannedDate;
  if (planOrder !== undefined) item.planOrder = planOrder;
  if (isDraft === true) item.isDraft = true;
  return item;
}

function comparePlannerItems(a: PlannerItem, b: PlannerItem): number {
  const orderDiff = (a.planOrder ?? 9999) - (b.planOrder ?? 9999);
  if (orderDiff !== 0) return orderDiff;
  const subjectDiff = subjectOrderIndex(a.subject) - subjectOrderIndex(b.subject);
  if (subjectDiff !== 0) return subjectDiff;
  return a.chapterName.localeCompare(b.chapterName);
}

export function buildExamPlan(
  exams: ExamEntry[],
  selectedExamIds: string[],
  now: Date = new Date()
): ExamPlanResult {
  const selectedSet = new Set(selectedExamIds);
  const selectedExams = exams.filter((e) => selectedSet.has(e.id) && e.category !== 'DEADLINE');
  const todayStr = formatLocalDate(now);

  let latestDiff = 6;
  for (const exam of selectedExams) {
    const examDate = parseLocalDate(exam.date);
    if (!examDate) continue;
    const diff = calendarDayDiff(now, examDate);
    if (diff > latestDiff) latestDiff = diff;
  }
  const totalDays = Math.min(60, Math.max(7, latestDiff + 1));

  const days: PlannerDay[] = [];
  const dayByDate = new Map<string, PlannerDay>();
  for (let offset = 0; offset < totalDays; offset += 1) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    d.setDate(d.getDate() + offset);
    const dateStr = formatLocalDate(d);
    const dayExams = exams
      .filter((e) => e.date === dateStr)
      .sort((a, b) => Number(selectedSet.has(b.id)) - Number(selectedSet.has(a.id)))
      .map((e) => ({
        id: e.id,
        title: e.title,
        category: e.category,
        ...(e.time ? { time: e.time } : {}),
      }));
    const day: PlannerDay = { date: dateStr, offset, items: [], exams: dayExams };
    days.push(day);
    dayByDate.set(dateStr, day);
  }

  const carryOver: PlannerItem[] = [];
  const unscheduled: PlannerItem[] = [];
  let hasDraftExams = false;
  let totalChapters = 0;
  let revisedChapters = 0;

  const pushToDay = (item: PlannerItem) => {
    if (item.plannedDate === undefined) return;
    const day = dayByDate.get(item.plannedDate);
    if (day) day.items.push(item);
  };

  for (const exam of selectedExams) {
    const saved = hasSavedPlan(exam);
    if (!saved) hasDraftExams = true;
    const draftAssignments = saved ? null : computeAutoSpreadAssignments(exam, now);

    for (const subject of SUBJECT_ORDER) {
      const list = exam.portions[subject] ?? [];
      for (const chapter of list) {
        if (isFullSyllabus(chapter.name)) continue;
        totalChapters += 1;
        const stage = getChapterStage(chapter);
        if (stage === 'revised') revisedChapters += 1;

        if (!saved) {
          if (stage === 'revised') continue;
          const assignment = draftAssignments?.get(chapter);
          if (!assignment) continue;
          pushToDay(
            toPlannerItem(exam, subject, chapter, assignment.plannedDate, assignment.planOrder, true)
          );
          continue;
        }

        const plannedDate = hasPlannedDate(chapter) ? chapter.plannedDate : undefined;
        const planOrder = typeof chapter.planOrder === 'number' ? chapter.planOrder : undefined;

        if (stage === 'revised') {
          if (plannedDate !== undefined && plannedDate >= todayStr) {
            pushToDay(toPlannerItem(exam, subject, chapter, plannedDate, planOrder));
          }
          continue;
        }

        if (plannedDate === undefined) {
          unscheduled.push(toPlannerItem(exam, subject, chapter, undefined, planOrder));
          continue;
        }

        const item = toPlannerItem(exam, subject, chapter, plannedDate, planOrder);
        if (plannedDate < todayStr) carryOver.push(item);
        else pushToDay(item);
      }
    }
  }

  for (const day of days) day.items.sort(comparePlannerItems);
  carryOver.sort(comparePlannerItems);
  unscheduled.sort(comparePlannerItems);

  return { days, carryOver, unscheduled, hasDraftExams, totalChapters, revisedChapters };
}

export interface MoveChapterPayload {
  examId: string;
  subject: SubjectKey;
  chapterId: string;
  targetDate: string | undefined; // undefined = move to Unscheduled
  targetIndex?: number; // index within targetDate
}

export function moveChapterInPlan(
  exams: ExamEntry[],
  selectedExamIds: string[],
  payload: MoveChapterPayload,
  now: Date = new Date()
): ExamEntry[] {
  const targetExam = exams.find((e) => e.id === payload.examId);
  if (!targetExam) return exams;
  const targetDate = payload.targetDate;

  const findChapterSubject = (exam: ExamEntry): SubjectKey | undefined => {
    const preferred = exam.portions[payload.subject] ?? [];
    if (preferred.some((c) => c.id === payload.chapterId)) return payload.subject;
    for (const subject of SUBJECT_ORDER) {
      const list = exam.portions[subject] ?? [];
      if (list.some((c) => c.id === payload.chapterId)) return subject;
    }
    return undefined;
  };

  if (!findChapterSubject(targetExam)) return exams;

  void selectedExamIds;
  const shouldMaterialize = !hasSavedPlan(targetExam);

  const working = shouldMaterialize
    ? autoDistributeExamChapters(exams, [payload.examId], now)
    : exams;
  const effectiveExam = working.find((e) => e.id === payload.examId) ?? targetExam;
  const actualSubject = findChapterSubject(effectiveExam);
  if (!actualSubject) return exams;

  const nextPortions: ExamEntry['portions'] = { ...effectiveExam.portions };
  for (const subject of SUBJECT_ORDER) {
    const list = effectiveExam.portions[subject];
    if (list) nextPortions[subject] = list.map((c) => ({ ...c }));
  }
  const clonedExam: ExamEntry = { ...effectiveExam, portions: nextPortions };
  const moving = (nextPortions[actualSubject] ?? []).find((c) => c.id === payload.chapterId);
  if (!moving) return exams;
  const sourceDate = moving.plannedDate;

  const collectDayEntries = (date: string): DayChapterEntry[] => {
    const entries: DayChapterEntry[] = [];
    for (const subject of SUBJECT_ORDER) {
      for (const chapter of nextPortions[subject] ?? []) {
        if (chapter === moving) continue;
        if (chapter.plannedDate !== date) continue;
        if (isFullSyllabus(chapter.name)) continue;
        entries.push({ subject, chapter });
      }
    }
    entries.sort((a, b) => {
      const orderDiff = (a.chapter.planOrder ?? 9999) - (b.chapter.planOrder ?? 9999);
      if (orderDiff !== 0) return orderDiff;
      const subjectDiff = subjectOrderIndex(a.subject) - subjectOrderIndex(b.subject);
      if (subjectDiff !== 0) return subjectDiff;
      return a.chapter.name.localeCompare(b.chapter.name);
    });
    return entries;
  };

  if (targetDate !== undefined) {
    const entries = collectDayEntries(targetDate);
    let insertIndex = entries.length;
    if (payload.targetIndex !== undefined && Number.isFinite(payload.targetIndex)) {
      insertIndex = Math.max(0, Math.min(entries.length, Math.floor(payload.targetIndex)));
    }
    entries.splice(insertIndex, 0, { subject: actualSubject, chapter: moving });
    moving.plannedDate = targetDate;
    entries.forEach((entry, index) => {
      entry.chapter.planOrder = index;
    });
  } else {
    delete moving.plannedDate;
    delete moving.planOrder;
  }

  if (sourceDate !== undefined && sourceDate !== targetDate) {
    collectDayEntries(sourceDate).forEach((entry, index) => {
      entry.chapter.planOrder = index;
    });
  }

  return working.map((e) => (e.id === payload.examId ? clonedExam : e));
}

export function autoDistributeExamChapters(
  exams: ExamEntry[],
  examIds: string[],
  now: Date = new Date()
): ExamEntry[] {
  const ids = new Set(examIds);
  let anyChanged = false;
  const nextExams = exams.map((exam) => {
    if (!ids.has(exam.id)) return exam;
    const assignments = computeAutoSpreadAssignments(exam, now);
    let examChanged = false;
    const nextPortions = { ...exam.portions } as ExamEntry['portions'];
    for (const subject of SUBJECT_ORDER) {
      const list = exam.portions[subject] ?? [];
      let subjectChanged = false;
      const nextList = list.map((chapter) => {
        if (isFullSyllabus(chapter.name)) return chapter;
        if (getChapterStage(chapter) === 'revised') {
          if (chapter.plannedDate === undefined && chapter.planOrder === undefined) return chapter;
          const copy = { ...chapter };
          delete copy.plannedDate;
          delete copy.planOrder;
          subjectChanged = true;
          return copy;
        }
        const assignment = assignments.get(chapter);
        if (!assignment) return chapter;
        if (
          chapter.plannedDate === assignment.plannedDate &&
          chapter.planOrder === assignment.planOrder
        ) {
          return chapter;
        }
        subjectChanged = true;
        return { ...chapter, plannedDate: assignment.plannedDate, planOrder: assignment.planOrder };
      });
      if (subjectChanged) {
        examChanged = true;
        nextPortions[subject] = nextList;
      }
    }
    if (!examChanged) return exam;
    anyChanged = true;
    return { ...exam, portions: nextPortions };
  });
  return anyChanged ? nextExams : exams;
}

export function clearExamPlan(exams: ExamEntry[], examIds: string[]): ExamEntry[] {
  const ids = new Set(examIds);
  let anyChanged = false;
  const nextExams = exams.map((exam) => {
    if (!ids.has(exam.id)) return exam;
    let examChanged = false;
    const nextPortions = { ...exam.portions } as ExamEntry['portions'];
    for (const subject of SUBJECT_ORDER) {
      const list = exam.portions[subject] ?? [];
      let subjectChanged = false;
      const nextList = list.map((chapter) => {
        if (chapter.plannedDate === undefined && chapter.planOrder === undefined) return chapter;
        const copy = { ...chapter };
        delete copy.plannedDate;
        delete copy.planOrder;
        subjectChanged = true;
        return copy;
      });
      if (subjectChanged) {
        examChanged = true;
        nextPortions[subject] = nextList;
      }
    }
    if (!examChanged) return exam;
    anyChanged = true;
    return { ...exam, portions: nextPortions };
  });
  return anyChanged ? nextExams : exams;
}

export function moveCarryOverToToday(
  exams: ExamEntry[],
  selectedExamIds: string[],
  now: Date = new Date()
): ExamEntry[] {
  const todayStr = formatLocalDate(now);
  const ids = new Set(selectedExamIds);
  let anyChanged = false;
  const nextExams = exams.map((exam) => {
    if (!ids.has(exam.id)) return exam;

    let maxTodayOrder = -1;
    for (const subject of SUBJECT_ORDER) {
      const list = exam.portions[subject] ?? [];
      for (const chapter of list) {
        if (chapter.plannedDate !== todayStr) continue;
        if (typeof chapter.planOrder === 'number' && chapter.planOrder > maxTodayOrder) {
          maxTodayOrder = chapter.planOrder;
        }
      }
    }

    const carry: DayChapterEntry[] = [];
    for (const subject of SUBJECT_ORDER) {
      const list = exam.portions[subject] ?? [];
      for (const chapter of list) {
        if (isFullSyllabus(chapter.name)) continue;
        if (getChapterStage(chapter) === 'revised') continue;
        if (!hasPlannedDate(chapter)) continue;
        const plannedDate = chapter.plannedDate;
        if (plannedDate !== undefined && plannedDate < todayStr) {
          carry.push({ subject, chapter });
        }
      }
    }
    if (carry.length === 0) return exam;

    carry.sort((a, b) => {
      const aDate = a.chapter.plannedDate ?? '';
      const bDate = b.chapter.plannedDate ?? '';
      if (aDate !== bDate) return aDate < bDate ? -1 : 1;
      const orderDiff = (a.chapter.planOrder ?? 9999) - (b.chapter.planOrder ?? 9999);
      if (orderDiff !== 0) return orderDiff;
      const subjectDiff = subjectOrderIndex(a.subject) - subjectOrderIndex(b.subject);
      if (subjectDiff !== 0) return subjectDiff;
      return a.chapter.name.localeCompare(b.chapter.name);
    });

    const orderByChapter = new Map<ChapterItem, number>();
    carry.forEach((entry, index) => {
      orderByChapter.set(entry.chapter, maxTodayOrder + 1 + index);
    });

    let examChanged = false;
    const nextPortions = { ...exam.portions } as ExamEntry['portions'];
    for (const subject of SUBJECT_ORDER) {
      const list = exam.portions[subject] ?? [];
      let subjectChanged = false;
      const nextList = list.map((chapter) => {
        const order = orderByChapter.get(chapter);
        if (order === undefined) return chapter;
        subjectChanged = true;
        return { ...chapter, plannedDate: todayStr, planOrder: order };
      });
      if (subjectChanged) {
        examChanged = true;
        nextPortions[subject] = nextList;
      }
    }
    if (!examChanged) return exam;
    anyChanged = true;
    return { ...exam, portions: nextPortions };
  });
  return anyChanged ? nextExams : exams;
}
