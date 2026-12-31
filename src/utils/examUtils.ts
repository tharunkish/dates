import type {
  ChapterConfidence,
  ChapterItem,
  ChapterStage,
  ExamCategory,
  ExamEntry,
  SubjectKey,
} from '../types';

export const CATEGORY_META: Record<
  ExamCategory,
  { label: string; color: string; bg: string; border: string }
> = {
  JEE: {
    label: 'JEE',
    color: '#F59E0B',
    bg: 'rgba(245, 158, 11, 0.14)',
    border: 'rgba(245, 158, 11, 0.32)',
  },
  MOCK: {
    label: 'Mock',
    color: '#60A5FA',
    bg: 'rgba(96, 165, 250, 0.14)',
    border: 'rgba(96, 165, 250, 0.32)',
  },
  KCET: {
    label: 'KCET',
    color: '#2DD4BF',
    bg: 'rgba(45, 212, 191, 0.14)',
    border: 'rgba(45, 212, 191, 0.32)',
  },
  PREBOARD: {
    label: 'Preboard',
    color: '#818CF8',
    bg: 'rgba(129, 140, 248, 0.14)',
    border: 'rgba(129, 140, 248, 0.32)',
  },
  BOARD: {
    label: 'Board',
    color: '#818CF8',
    bg: 'rgba(129, 140, 248, 0.14)',
    border: 'rgba(129, 140, 248, 0.32)',
  },
  DEADLINE: {
    label: 'Deadline',
    color: '#FB7185',
    bg: 'rgba(251, 113, 133, 0.14)',
    border: 'rgba(251, 113, 133, 0.32)',
  },
};

export function getExamMeta(exam: ExamEntry) {
  if (exam.category === 'MOCK' && exam.title.toUpperCase().startsWith('KCET')) {
    return {
      label: 'KCET',
      color: '#2DD4BF',
      bg: 'rgba(45, 212, 191, 0.14)',
      border: 'rgba(45, 212, 191, 0.32)',
    };
  }
  return CATEGORY_META[exam.category];
}

export const SUBJECT_LABELS: Record<SubjectKey, string> = {
  physics: 'PHYSICS',
  chemistry: 'CHEMISTRY',
  maths: 'MATHS',
  cs: 'COMPUTER SCIENCE',
  english: 'ENGLISH CORE',
};

export const SUBJECT_ORDER: SubjectKey[] = ['physics', 'chemistry', 'maths', 'cs', 'english'];

export const SUBJECT_META: Record<
  SubjectKey,
  { label: string; short: string; color: string }
> = {
  physics: { label: 'PHYSICS', short: 'PHY', color: '#38BDF8' },
  chemistry: { label: 'CHEMISTRY', short: 'CHEM', color: '#34D399' },
  maths: { label: 'MATHS', short: 'MATH', color: '#FB923C' },
  cs: { label: 'COMPUTER SCIENCE', short: 'CS', color: '#A78BFA' },
  english: { label: 'ENGLISH CORE', short: 'ENG', color: '#F472B6' },
};

export function getDayNumber(dateStr: string): string {
  const d = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return '--';
  return String(d.getDate()).padStart(2, '0');
}

export function getWeekdayShort(dateStr: string): string {
  const d = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-IN', { weekday: 'short' }).toUpperCase();
}

export function getExamDateTime(exam: ExamEntry): Date {
  const timePart = exam.time && /^\d{2}:\d{2}$/.test(exam.time) ? exam.time : '09:00';
  return new Date(`${exam.date}T${timePart}:00`);
}

export function getCountdown(exam: ExamEntry, now: Date = new Date()) {
  const target = getExamDateTime(exam);
  const diffMs = target.getTime() - now.getTime();
  const isPast = diffMs < 0;
  const absMs = Math.abs(diffMs);

  const totalHours = Math.floor(absMs / (1000 * 60 * 60));
  const days = Math.floor(totalHours / 24);
  const hours = totalHours % 24;
  const minutes = Math.floor((absMs % (1000 * 60 * 60)) / (1000 * 60));

  // Calendar-day difference for accurate TODAY / TOMORROW labels
  const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const targetMidnight = new Date(target.getFullYear(), target.getMonth(), target.getDate()).getTime();
  const calendarDays = Math.round((targetMidnight - todayMidnight) / (1000 * 60 * 60 * 24));

  let badge = '';
  if (isPast) {
    badge = calendarDays === 0 ? 'Passed' : `${Math.abs(calendarDays)}d ago`;
  } else if (calendarDays === 0) {
    badge = hours === 0 ? `${minutes}m` : `Today · ${hours}h`;
  } else if (calendarDays === 1) {
    badge = 'Tomorrow';
  } else {
    badge = `${calendarDays}d`;
  }

  return { isPast, days, hours, minutes, diffMs, badge };
}

export function formatReadableDate(dateStr: string): string {
  const d = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('en-IN', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export const STAGE_META: Record<
  ChapterStage,
  { label: string; short: string; weight: number; color: string; bg: string; border: string }
> = {
  none: {
    label: 'Not started',
    short: 'Not started',
    weight: 0,
    color: '#71717A',
    bg: 'rgba(113, 113, 122, 0.14)',
    border: 'rgba(113, 113, 122, 0.32)',
  },
  theory: {
    label: 'Theory',
    short: 'Theory',
    weight: 1 / 3,
    color: '#60A5FA',
    bg: 'rgba(96, 165, 250, 0.14)',
    border: 'rgba(96, 165, 250, 0.32)',
  },
  practice: {
    label: 'Practice',
    short: 'Practice',
    weight: 2 / 3,
    color: '#FBBF24',
    bg: 'rgba(251, 191, 36, 0.14)',
    border: 'rgba(251, 191, 36, 0.32)',
  },
  revised: {
    label: 'Revised',
    short: 'Revised',
    weight: 1,
    color: '#34D399',
    bg: 'rgba(52, 211, 153, 0.14)',
    border: 'rgba(52, 211, 153, 0.32)',
  },
};

export const STAGE_ORDER: ChapterStage[] = ['none', 'theory', 'practice', 'revised'];

const VALID_STAGES = new Set<string>(STAGE_ORDER);

export function getChapterStage(ch: ChapterItem): ChapterStage {
  if (ch.stage && VALID_STAGES.has(ch.stage)) return ch.stage;
  return ch.done || ch.done2 ? 'revised' : 'none';
}

export function nextStage(stage: ChapterStage): ChapterStage | null {
  switch (stage) {
    case 'none':
      return 'theory';
    case 'theory':
      return 'practice';
    case 'practice':
      return 'revised';
    case 'revised':
      return null;
  }
}

export function cycleStage(stage: ChapterStage): ChapterStage {
  switch (stage) {
    case 'none':
      return 'theory';
    case 'theory':
      return 'practice';
    case 'practice':
      return 'revised';
    case 'revised':
      return 'none';
  }
}

export function withChapterStage(
  ch: ChapterItem,
  stage: ChapterStage,
  now: number = Date.now()
): ChapterItem {
  if (stage === 'none') {
    const { stage: _stage, done: _done, done2: _done2, doneAt: _doneAt, ...rest } = ch;
    void _stage;
    void _done;
    void _done2;
    void _doneAt;
    return rest;
  }
  const next: ChapterItem = {
    ...ch,
    stage,
    done: stage === 'revised',
  };
  delete next.done2;
  if (stage === 'revised') {
    next.doneAt = now;
  } else {
    delete next.doneAt;
  }
  return next;
}

export function getPortionStats(exam: ExamEntry) {
  const all = [
    ...exam.portions.physics,
    ...exam.portions.chemistry,
    ...exam.portions.maths,
    ...(exam.portions.cs ?? []),
    ...(exam.portions.english ?? []),
  ];
  const total = all.length;
  const done = all.filter((c) => getChapterStage(c) === 'revised').length;
  const inPractice = all.filter((c) => getChapterStage(c) === 'practice').length;
  const pct =
    total === 0
      ? 0
      : Math.round(
          (all.reduce((sum, c) => sum + STAGE_META[getChapterStage(c)].weight, 0) / total) * 100
        );
  return { total, done, inPractice, pct };
}

export function getPacing(exam: ExamEntry, now: Date = new Date()) {
  const stats = getPortionStats(exam);
  const remaining = stats.total - stats.done;
  const remainingExclPractice = Math.max(0, remaining - stats.inPractice);
  const cd = getCountdown(exam, now);
  const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const targetMidnight = new Date(
    getExamDateTime(exam).getFullYear(),
    getExamDateTime(exam).getMonth(),
    getExamDateTime(exam).getDate()
  ).getTime();
  const rawDays = Math.round((targetMidnight - todayMidnight) / (1000 * 60 * 60 * 24));
  const adjustedDays = now.getHours() >= 15 ? rawDays - 1 : rawDays;
  const daysLeft = Math.max(1, adjustedDays);
  const perDay = remaining === 0 ? 0 : Number((remaining / daysLeft).toFixed(1));
  const perDayExclPractice =
    remainingExclPractice === 0 ? 0 : Number((remainingExclPractice / daysLeft).toFixed(1));
  return {
    remaining,
    remainingExclPractice,
    inPractice: stats.inPractice,
    daysLeft,
    perDay,
    perDayExclPractice,
    isBehind: !cd.isPast && remaining > 0 && perDay > 3,
  };
}

export function isChapterStale(chapter: ChapterItem, now: Date = new Date()): boolean {
  if (getChapterStage(chapter) !== 'revised' || !chapter.doneAt) return false;
  const TWO_DAYS_MS = 2 * 24 * 60 * 60 * 1000;
  return now.getTime() - chapter.doneAt > TWO_DAYS_MS;
}

export function getSubjectProgress(
  exam: ExamEntry
): Array<{ subject: SubjectKey; total: number; done: number; pct: number }> {
  return SUBJECT_ORDER.map((subject) => {
    const list = exam.portions[subject] ?? [];
    const done = list.filter((c) => getChapterStage(c) === 'revised').length;
    const pct =
      list.length === 0
        ? 0
        : Math.round(
            (list.reduce((sum, c) => sum + STAGE_META[getChapterStage(c)].weight, 0) /
              list.length) *
              100
          );
    return {
      subject,
      total: list.length,
      done,
      pct,
    };
  }).filter((row) => row.total > 0);
}

export interface ChapterInsights {
  total: number;
  done: number;
  pct: number;
  remaining: number;
  remainingExclPractice: number;
  weak: number;
  flagged: number;
  dueRevision: number;
  next?: {
    subject: SubjectKey;
    chapter: ChapterItem;
    action: 'advance' | 'revise';
    targetStage: ChapterStage;
  };
}

export function getChapterInsights(exam: ExamEntry, now: Date = new Date()): ChapterInsights {
  const stats = getPortionStats(exam);
  let weak = 0;
  let flagged = 0;
  let dueRevision = 0;
  let firstUndone: ChapterInsights['next'];
  let firstPriority: ChapterInsights['next'];
  let firstStale: ChapterInsights['next'];

  for (const subject of SUBJECT_ORDER) {
    const list = exam.portions[subject] ?? [];
    for (const chapter of list) {
      if (chapter.confidence === 'weak') weak += 1;
      if (chapter.flagged === true) flagged += 1;
      if (isChapterStale(chapter, now)) {
        dueRevision += 1;
        firstStale ??= { subject, chapter, action: 'revise', targetStage: 'revised' };
      }
      const stage = getChapterStage(chapter);
      if (stage !== 'revised') {
        const advance: ChapterInsights['next'] = {
          subject,
          chapter,
          action: 'advance',
          targetStage: nextStage(stage) ?? 'revised',
        };
        firstUndone ??= advance;
        if (chapter.flagged === true || chapter.confidence === 'weak') {
          firstPriority ??= advance;
        }
      }
    }
  }

  return {
    total: stats.total,
    done: stats.done,
    pct: stats.pct,
    remaining: stats.total - stats.done,
    remainingExclPractice: Math.max(0, stats.total - stats.done - stats.inPractice),
    weak,
    flagged,
    dueRevision,
    next: firstPriority ?? firstUndone ?? firstStale,
  };
}

export const CONFIDENCE_META: Record<
  ChapterConfidence,
  { label: string; color: string; bg: string; border: string }
> = {
  weak: {
    label: 'Weak',
    color: '#FB7185',
    bg: 'rgba(251, 113, 133, 0.14)',
    border: 'rgba(251, 113, 133, 0.32)',
  },
  okay: {
    label: 'Okay',
    color: '#FBBF24',
    bg: 'rgba(251, 191, 36, 0.14)',
    border: 'rgba(251, 191, 36, 0.32)',
  },
  strong: {
    label: 'Strong',
    color: '#34D399',
    bg: 'rgba(52, 211, 153, 0.14)',
    border: 'rgba(52, 211, 153, 0.32)',
  },
};

export function getAttentionChapters(
  exam: ExamEntry
): Array<{ subject: SubjectKey; chapter: ChapterItem }> {
  const subjects: SubjectKey[] = ['physics', 'chemistry', 'maths', 'cs', 'english'];
  const result: Array<{ subject: SubjectKey; chapter: ChapterItem }> = [];
  for (const subject of subjects) {
    const list = exam.portions[subject];
    if (!list) continue;
    for (const chapter of list) {
      if (chapter.flagged === true || chapter.confidence === 'weak') {
        result.push({ subject, chapter });
      }
    }
  }
  return result;
}

export function parseNaturalExamInput(raw: string, now: Date = new Date()): {
  title?: string;
  date?: string;
  time?: string;
  category?: ExamCategory;
} {
  let text = raw.trim();
  if (!text) return {};

  let category: ExamCategory | undefined;
  const catMatch = text.match(/#(jee|mock|kcet|preboard|board|deadline)\b/i);
  if (catMatch) {
    category = catMatch[1].toUpperCase() as ExamCategory;
    text = text.replace(catMatch[0], '').trim();
  }

  let time: string | undefined;
  const timeMatch = text.match(/\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/i);
  if (timeMatch) {
    let h = parseInt(timeMatch[1], 10);
    const m = timeMatch[2] ? parseInt(timeMatch[2], 10) : 0;
    const meridiem = timeMatch[3].toLowerCase();
    if (meridiem === 'pm' && h < 12) h += 12;
    if (meridiem === 'am' && h === 12) h = 0;
    time = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
    text = text.replace(timeMatch[0], '').trim();
  }

  let date: string | undefined;
  const pad = (n: number) => String(n).padStart(2, '0');
  const fmt = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

  if (/\btoday\b/i.test(text)) {
    date = fmt(now);
    text = text.replace(/\btoday\b/i, '').trim();
  } else if (/\btomorrow\b/i.test(text)) {
    const d = new Date(now);
    d.setDate(d.getDate() + 1);
    date = fmt(d);
    text = text.replace(/\btomorrow\b/i, '').trim();
  } else {
    const dayNames = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
    const dayRegex = new RegExp(`\\b(?:next\\s+)?(${dayNames.join('|')})\\b`, 'i');
    const dayMatch = text.match(dayRegex);
    if (dayMatch) {
      const targetIdx = dayNames.indexOf(dayMatch[1].toLowerCase());
      const d = new Date(now);
      let diff = (targetIdx - d.getDay() + 7) % 7;
      if (diff === 0 || /^next\s+/i.test(dayMatch[0])) diff += 7;
      d.setDate(d.getDate() + diff);
      date = fmt(d);
      text = text.replace(dayMatch[0], '').trim();
    }
  }

  const title = text.replace(/\s{2,}/g, ' ').trim();
  return { ...(title ? { title } : {}), date, time, category };
}
