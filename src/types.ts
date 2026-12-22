export type ExamCategory = 'JEE' | 'MOCK' | 'KCET' | 'PREBOARD' | 'BOARD' | 'DEADLINE';

export type SubjectKey = 'physics' | 'chemistry' | 'maths' | 'cs' | 'english';

export type ChapterConfidence = 'weak' | 'okay' | 'strong';

export type ChapterStage = 'none' | 'theory' | 'practice' | 'revised';

export interface ChapterItem {
  id: string;
  name: string;
  stage?: ChapterStage; // source of truth; absent => infer legacy
  /** @deprecated legacy mirror of stage === 'revised' */
  done?: boolean;
  /** @deprecated ignored */
  done2?: boolean;
  doneAt?: number; // timestamp stage became 'revised' (stale check)
  confidence?: ChapterConfidence;
  notes?: string;
  flagged?: boolean;
  /** Optional YYYY-MM-DD day this chapter is placed on in the Plan tab. */
  plannedDate?: string;
  /** Optional sort index within `plannedDate` (lower = earlier). */
  planOrder?: number;
}

export interface ExamPortions {
  physics: ChapterItem[];
  chemistry: ChapterItem[];
  maths: ChapterItem[];
  cs?: ChapterItem[];
  english?: ChapterItem[];
}

export interface TodoItem {
  id: string;
  text: string;
  done: boolean;
  pinned?: boolean;
  dueDate?: string;
  createdAt?: number;
  /** Last-modified time; used to reconcile cloud-sync merges deterministically. */
  updatedAt?: number;
  /** Tombstone: deleted tasks stay in the array (hidden) so deletions propagate through sync. */
  deleted?: boolean;
}

export interface ExamResult {
  score: number;
  outOf: number;
  percentile?: number;
  physics?: number;
  chemistry?: number;
  maths?: number;
  tags?: string[];
}

export interface ExamEntry {
  id: string;
  title: string;
  category: ExamCategory;
  date: string; // YYYY-MM-DD
  time?: string; // HH:mm
  venue?: string;
  targetScore?: string;
  notes?: string;
  portions: ExamPortions;
  /** @deprecated kept optional for old synced data; no UI uses it. */
  twoPass?: boolean;
  result?: ExamResult;
}

export interface StudySession {
  id: string;
  chapterKey: string; // `${subject}:${normalizeChapterName(name)}`
  chapterName: string;
  subject: SubjectKey;
  startedAt: number;
  endedAt: number;
  seconds: number;
  questions: number;
  examId?: string;
}

export interface ActiveSession {
  id: string;
  chapterKey: string;
  chapterName: string;
  subject: SubjectKey;
  targetStage: ChapterStage; // 'theory' | 'practice' | 'revised'
  examId?: string;
  startedAt: number;
  questions: number;
  /** 'open' = stopwatch, 'countdown' = target duration timer */
  mode?: 'open' | 'countdown';
  /** Target seconds when mode === 'countdown' */
  durationSeconds?: number;
  /** Timestamp when currently paused; undefined while running */
  pausedAt?: number;
  /** Total milliseconds spent paused before the current pause */
  pausedMs?: number;
}
