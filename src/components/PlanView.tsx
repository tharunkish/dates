import { useMemo, useState } from 'react';
import type { CSSProperties, DragEvent, ReactNode } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  CalendarDays,
  Check,
  ChevronDown,
  Eraser,
  GripVertical,
  Play,
  Sparkles,
  X,
} from 'lucide-react';
import type { ActiveSession, ChapterStage, ExamEntry, StudySession, SubjectKey } from '../types';
import { buildExamPlan, getPlannerStartOffset } from '../utils/planUtils';
import type { MoveChapterPayload, PlannerDay, PlannerItem, PlanTask } from '../utils/planUtils';
import { formatDuration, getSessionStats } from '../utils/sessionUtils';
import {
  CATEGORY_META,
  STAGE_META,
  SUBJECT_META,
  getCountdown,
  getExamMeta,
  getPortionStats,
  nextStage,
} from '../utils/examUtils';
import { StagePill } from './StageControl';

export interface PlanViewProps {
  exams: ExamEntry[];
  now: Date;
  sessions: StudySession[];
  activeSession: ActiveSession | null;
  selectedExamIds: string[];
  onChangeSelectedExamIds: (ids: string[]) => void;
  onMoveChapter: (payload: MoveChapterPayload) => void;
  onAutoDistribute: (examIds: string[]) => void;
  onClearExamPlan: (examIds: string[]) => void;
  onMoveCarryOverToToday: (examIds: string[]) => void;
  onSetChapterStage: (chapterKey: string, stage: ChapterStage) => void;
  onStartSession: (task: PlanTask) => void;
  onOpenExam: (examId: string) => void;
}

interface DragPayload {
  examId: string;
  subject: SubjectKey;
  chapterId: string;
  sourceDate: string | undefined;
  sourceIndex: number;
}

interface MoveSheetState {
  item: PlannerItem;
  sourceDate: string | undefined;
  sourceIndex: number;
}

interface InsertTarget {
  date: string | undefined;
  index: number;
}

function shortDateLabel(dateStr: string): string {
  const d = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('en-IN', { weekday: 'short', day: '2-digit', month: 'short' });
}

function dayLabel(dateStr: string, offset: number): string {
  if (offset === 0) return 'Today';
  if (offset === 1) return 'Tomorrow';
  return shortDateLabel(dateStr);
}

function calendarDaysUntil(dateStr: string, now: Date): number {
  const target = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(target.getTime())) return 0;
  const from = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  return Math.round((target.getTime() - from) / 86400000);
}

function relativeDayLabel(ts: number, now: Date): string {
  const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const diff = Math.round((startOfDay(now) - startOfDay(new Date(ts))) / 86400000);
  if (diff <= 0) return 'Today';
  if (diff === 1) return 'Yesterday';
  if (diff < 7) return `${diff}d ago`;
  return new Date(ts).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
}

function resolveInsertIndex(
  sourceDate: string | undefined,
  sourceIndex: number,
  targetDate: string | undefined,
  targetIndex: number,
  before: boolean
): number {
  if (sourceDate !== targetDate) return before ? targetIndex : targetIndex + 1;
  if (targetIndex === sourceIndex) return sourceIndex;
  if (before) return targetIndex > sourceIndex ? targetIndex - 1 : targetIndex;
  return targetIndex > sourceIndex ? targetIndex : targetIndex + 1;
}

function appendIndex(payload: DragPayload, date: string | undefined, length: number): number {
  return payload.sourceDate === date ? Math.max(0, length - 1) : length;
}

const ghostIconButton: CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: '28px',
  height: '28px',
  borderRadius: '7px',
  border: '1px solid rgba(255,255,255,0.09)',
  background: 'rgba(255,255,255,0.03)',
  color: '#A1A1AA',
  cursor: 'pointer',
  flexShrink: 0,
  padding: 0,
};

function playButtonStyle(isActive: boolean, blocked: boolean): CSSProperties {
  return {
    ...ghostIconButton,
    color: isActive ? '#34D399' : blocked ? '#52525B' : '#A1A1AA',
    borderColor: isActive ? 'rgba(52, 211, 153, 0.45)' : 'rgba(255,255,255,0.09)',
    background: isActive ? 'rgba(52, 211, 153, 0.12)' : 'rgba(255,255,255,0.03)',
    cursor: blocked ? 'not-allowed' : 'pointer',
    opacity: blocked && !isActive ? 0.5 : 1,
  };
}

const quietButtonStyle: CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: '6px',
  padding: '6px 11px',
  fontSize: '12px',
};

export const PlanView = ({
  exams,
  now,
  sessions,
  activeSession,
  selectedExamIds,
  onChangeSelectedExamIds,
  onMoveChapter,
  onAutoDistribute,
  onClearExamPlan,
  onMoveCarryOverToToday,
  onSetChapterStage,
  onStartSession,
  onOpenExam,
}: PlanViewProps) => {
  const [drag, setDrag] = useState<DragPayload | null>(null);
  const [draggedExamId, setDraggedExamId] = useState<string | null>(null);
  const [planAreaActive, setPlanAreaActive] = useState(false);
  const [overDayDate, setOverDayDate] = useState<string | null>(null);
  const [overUnscheduled, setOverUnscheduled] = useState(false);
  const [insertTarget, setInsertTarget] = useState<InsertTarget | null>(null);
  const [moveState, setMoveState] = useState<MoveSheetState | null>(null);
  const [showAllDays, setShowAllDays] = useState(false);
  const [unscheduledOverride, setUnscheduledOverride] = useState<boolean | null>(null);
  const [effortOpen, setEffortOpen] = useState(false);

  const plan = useMemo(
    () => buildExamPlan(exams, selectedExamIds, now),
    [exams, selectedExamIds, now]
  );
  const stats = useMemo(() => getSessionStats(sessions, now), [sessions, now]);

  const stripExams = useMemo(() => {
    const selected = new Set(selectedExamIds);
    return exams
      .filter(
        (exam) =>
          exam.category !== 'DEADLINE' &&
          (!getCountdown(exam, now).isPast || selected.has(exam.id))
      )
      .sort(
        (a, b) =>
          a.date.localeCompare(b.date) ||
          (a.time ?? '').localeCompare(b.time ?? '') ||
          a.title.localeCompare(b.title)
      );
  }, [exams, selectedExamIds, now]);

  const hasAnySavedPlan = useMemo(
    () =>
      exams
        .filter((exam) => selectedExamIds.includes(exam.id))
        .some((exam) =>
          ([exam.portions.physics, exam.portions.chemistry, exam.portions.maths, exam.portions.cs, exam.portions.english] as const).some(
            (list) =>
              list?.some((ch) => typeof ch.plannedDate === 'string' && ch.plannedDate.length > 0) ?? false
          )
        ),
    [exams, selectedExamIds]
  );

  const startOffset = getPlannerStartOffset(now);
  const purelyDraft =
    selectedExamIds.length > 0 && plan.hasDraftExams && !hasAnySavedPlan;
  const unscheduledOpen =
    unscheduledOverride ?? (plan.unscheduled.length > 0 && !purelyDraft);
  const visibleDays = showAllDays ? plan.days : plan.days.slice(0, 14);
  const moveDay =
    moveState && moveState.sourceDate !== undefined
      ? plan.days.find((day) => day.date === moveState.sourceDate)
      : undefined;

  const toggleExam = (examId: string) => {
    onChangeSelectedExamIds(
      selectedExamIds.includes(examId)
        ? selectedExamIds.filter((id) => id !== examId)
        : [...selectedExamIds, examId]
    );
  };

  const clearDragStates = () => {
    setDrag(null);
    setOverDayDate(null);
    setOverUnscheduled(false);
    setInsertTarget(null);
    setDraggedExamId(null);
    setPlanAreaActive(false);
  };

  const performMove = (
    payloadDrag: DragPayload,
    targetDate: string | undefined,
    targetIndex: number
  ) => {
    if (payloadDrag.sourceDate === targetDate && targetIndex === payloadDrag.sourceIndex) return;
    const payload: MoveChapterPayload = {
      examId: payloadDrag.examId,
      subject: payloadDrag.subject,
      chapterId: payloadDrag.chapterId,
      targetDate,
      targetIndex,
    };
    onMoveChapter(payload);
  };

  const setOverFor = (date: string | undefined) => {
    if (date === undefined) {
      setOverUnscheduled(true);
      setOverDayDate(null);
    } else {
      setOverDayDate(date);
      setOverUnscheduled(false);
    }
  };

  const setInsert = (date: string | undefined, index: number) => {
    setInsertTarget((prev) =>
      prev && prev.date === date && prev.index === index ? prev : { date, index }
    );
  };

  const insertDisplayIndex = (date: string | undefined): number | null => {
    if (!insertTarget || !drag) return null;
    if (insertTarget.date !== date) return null;
    const raw = insertTarget.index;
    return drag.sourceDate === date && raw > drag.sourceIndex ? raw + 1 : raw;
  };

  const handleZoneDragOver = (
    e: DragEvent<HTMLElement>,
    date: string | undefined,
    length: number
  ) => {
    if (!drag) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (date === undefined) setUnscheduledOverride(true);
    setOverFor(date);
    setInsert(date, appendIndex(drag, date, length));
  };

  const handleZoneDragLeave = (e: DragEvent<HTMLElement>, date: string | undefined) => {
    if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
    if (date === undefined) {
      setOverUnscheduled(false);
    } else {
      setOverDayDate(null);
    }
    setInsertTarget((prev) => (prev && prev.date === date ? null : prev));
  };

  const handleZoneDrop = (
    e: DragEvent<HTMLElement>,
    date: string | undefined,
    length: number
  ) => {
    if (!drag) return;
    e.preventDefault();
    const payload = drag;
    const targetIndex =
      insertTarget && insertTarget.date === date
        ? insertTarget.index
        : appendIndex(payload, date, length);
    clearDragStates();
    performMove(payload, date, targetIndex);
  };

  const handleExamAreaDragOver = (e: DragEvent<HTMLDivElement>) => {
    if (!draggedExamId) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
    if (!planAreaActive) setPlanAreaActive(true);
  };

  const handleExamAreaDragLeave = (e: DragEvent<HTMLDivElement>) => {
    if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
    setPlanAreaActive(false);
  };

  const handleExamAreaDrop = (e: DragEvent<HTMLDivElement>) => {
    if (!draggedExamId) return;
    e.preventDefault();
    const examId = draggedExamId;
    setDraggedExamId(null);
    setPlanAreaActive(false);
    if (!selectedExamIds.includes(examId)) {
      onChangeSelectedExamIds([...selectedExamIds, examId]);
    }
  };

  const toPlanTask = (item: PlannerItem): PlanTask => {
    const targetStage = nextStage(item.stage) ?? 'revised';
    return {
      id: `${item.chapterKey}@${targetStage}`,
      chapterKey: item.chapterKey,
      chapterName: item.chapterName,
      subject: item.subject,
      targetStage,
      examId: item.examId,
      examTitle: item.examTitle,
      daysUntilExam: calendarDaysUntil(item.examDate, now),
      reason: item.flagged ? 'flagged' : item.weak ? 'weak' : 'normal',
    };
  };

  const openMoveSheet = (item: PlannerItem, sourceDate: string | undefined, sourceIndex: number) => {
    setMoveState({ item, sourceDate, sourceIndex });
  };

  const sheetDragPayload = (): DragPayload | null => {
    if (!moveState) return null;
    return {
      examId: moveState.item.examId,
      subject: moveState.item.subject,
      chapterId: moveState.item.chapterId,
      sourceDate: moveState.sourceDate,
      sourceIndex: moveState.sourceIndex,
    };
  };

  const sheetMoveToDay = (date: string, dayLength: number) => {
    const payloadDrag = sheetDragPayload();
    if (!payloadDrag || !moveState) return;
    const targetIndex =
      moveState.sourceDate === date ? Math.max(0, dayLength - 1) : dayLength;
    setMoveState(null);
    performMove(payloadDrag, date, targetIndex);
  };

  const sheetMoveToUnscheduled = () => {
    const payloadDrag = sheetDragPayload();
    if (!payloadDrag) return;
    setMoveState(null);
    performMove(payloadDrag, undefined, 0);
  };

  const moveWithinDay = (delta: number) => {
    if (!moveState || moveState.sourceDate === undefined || !moveDay) return;
    const targetIndex = moveState.sourceIndex + delta;
    if (targetIndex < 0 || targetIndex > moveDay.items.length - 1) return;
    onMoveChapter({
      examId: moveState.item.examId,
      subject: moveState.item.subject,
      chapterId: moveState.item.chapterId,
      targetDate: moveState.sourceDate,
      targetIndex,
    });
    setMoveState({ ...moveState, sourceIndex: targetIndex });
  };

  const insertLine = (
    <div
      aria-hidden="true"
      style={{
        height: '2px',
        borderRadius: '999px',
        background: '#60A5FA',
        margin: '1px 6px',
        pointerEvents: 'none',
      }}
    />
  );

  const renderCard = (
    item: PlannerItem,
    sourceDate: string | undefined,
    index: number,
    grouped = false
  ) => {
    const subjectMeta = SUBJECT_META[item.subject];
    const examMeta = CATEGORY_META[item.examCategory];
    const isActive = activeSession?.chapterKey === item.chapterKey;
    const isDragged =
      drag !== null && drag.examId === item.examId && drag.chapterId === item.chapterId;
    const showInsertLine = drag !== null && insertDisplayIndex(sourceDate) === index;
    const stageNext = nextStage(item.stage) ?? 'none';
    const playTitle = isActive
      ? 'In session'
      : activeSession
        ? 'Finish the current session first'
        : 'Start focus session';
    return (
      <div
        key={`${item.examId}:${item.chapterId}`}
        className={`plan-card${isDragged ? ' plan-card-dragging' : ''}`}
        draggable
        onDragStart={(e) => {
          e.dataTransfer.effectAllowed = 'move';
          e.dataTransfer.setData('text/plain', `chapter:${item.examId}:${item.chapterId}`);
          setDrag({
            examId: item.examId,
            subject: item.subject,
            chapterId: item.chapterId,
            sourceDate,
            sourceIndex: index,
          });
        }}
        onDragEnd={() => clearDragStates()}
        onDragOver={(e) => {
          if (!drag) return;
          e.preventDefault();
          e.stopPropagation();
          e.dataTransfer.dropEffect = 'move';
          const rect = e.currentTarget.getBoundingClientRect();
          const before = e.clientY < rect.top + rect.height / 2;
          setOverFor(sourceDate);
          setInsert(
            sourceDate,
            resolveInsertIndex(drag.sourceDate, drag.sourceIndex, sourceDate, index, before)
          );
        }}
        onDrop={(e) => {
          if (!drag) return;
          e.preventDefault();
          e.stopPropagation();
          const rect = e.currentTarget.getBoundingClientRect();
          const before = e.clientY < rect.top + rect.height / 2;
          const payloadDrag = drag;
          const targetIndex = resolveInsertIndex(
            payloadDrag.sourceDate,
            payloadDrag.sourceIndex,
            sourceDate,
            index,
            before
          );
          clearDragStates();
          performMove(payloadDrag, sourceDate, targetIndex);
        }}
        style={{
          position: 'relative',
          display: 'flex',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '8px',
          padding: '8px 10px',
          borderRadius: '8px',
          minWidth: 0,
          maxWidth: '100%',
          boxSizing: 'border-box',
          border: `1px solid ${isActive ? 'rgba(52, 211, 153, 0.45)' : 'rgba(255,255,255,0.07)'}`,
          background: isActive ? 'rgba(52, 211, 153, 0.06)' : 'rgba(255,255,255,0.025)',
          borderLeft: `3px solid ${isActive ? '#34D399' : subjectMeta.color}`,
        }}
      >
        {showInsertLine && (
          <span
            aria-hidden="true"
            style={{
              position: 'absolute',
              top: '-4px',
              left: '8px',
              right: '8px',
              height: '2px',
              borderRadius: '999px',
              background: '#60A5FA',
              pointerEvents: 'none',
            }}
          />
        )}
        <span
          title="Drag to move"
          style={{ display: 'inline-flex', color: '#52525B', cursor: 'grab', flexShrink: 0 }}
        >
          <GripVertical size={14} />
        </span>
        <span
          className="mono"
          style={{
            fontSize: '9.5px',
            fontWeight: 700,
            letterSpacing: '0.06em',
            color: subjectMeta.color,
            background: `${subjectMeta.color}1A`,
            border: `1px solid ${subjectMeta.color}33`,
            borderRadius: '6px',
            padding: '2px 6px',
            whiteSpace: 'nowrap',
            flexShrink: 0,
          }}
        >
          {subjectMeta.short}
        </span>
        <span
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            flex: '1 1 140px',
            minWidth: 0,
            overflow: 'hidden',
          }}
        >
          <span
            title={`${item.chapterName} · ${STAGE_META[item.stage].label}`}
            style={{
              fontSize: '13px',
              color: '#E4E4E7',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
              minWidth: 0,
            }}
          >
            {item.chapterName}
          </span>
          {item.flagged ? (
            <span
              title="Flagged"
              style={{ width: '6px', height: '6px', borderRadius: '999px', background: '#FB7185', flexShrink: 0 }}
            />
          ) : item.weak ? (
            <span
              title="Weak"
              style={{ width: '6px', height: '6px', borderRadius: '999px', background: '#FBBF24', flexShrink: 0 }}
            />
          ) : null}
        </span>
        {selectedExamIds.length > 1 && !grouped && (
          <span
            className="mono"
            title={item.examTitle}
            style={{
              fontSize: '9px',
              letterSpacing: '0.04em',
              color: examMeta.color,
              background: 'rgba(0,0,0,0.25)',
              border: `1px solid ${examMeta.color}33`,
              padding: '1px 6px',
              borderRadius: '999px',
              maxWidth: '96px',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
              flexShrink: 1,
            }}
          >
            {item.examTitle}
          </span>
        )}
        <span
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            flexShrink: 0,
            marginLeft: 'auto',
          }}
        >
          <span key={item.stage} className="stage-pop" style={{ display: 'inline-flex' }}>
            <StagePill
              stage={item.stage}
              compact
              arrow
              onClick={() => onSetChapterStage(item.chapterKey, stageNext)}
            />
          </span>
          <button
            type="button"
            aria-label={isActive ? `${item.chapterName} in session` : `Start session: ${item.chapterName}`}
            title={playTitle}
            disabled={Boolean(activeSession)}
            onClick={() => onStartSession(toPlanTask(item))}
            style={playButtonStyle(isActive, Boolean(activeSession))}
          >
            <Play size={13} fill={isActive ? 'currentColor' : 'none'} />
          </button>
          <button
            type="button"
            aria-label={`Move ${item.chapterName}`}
            title="Move chapter"
            onClick={() => openMoveSheet(item, sourceDate, index)}
            style={ghostIconButton}
          >
            <ArrowUpDown size={13} />
          </button>
        </span>
      </div>
    );
  };

  const multiExam = selectedExamIds.length > 1;

  const groupItemsByExam = (items: PlannerItem[]): Array<{ examId: string; entries: Array<{ item: PlannerItem; index: number }> }> => {
    const byExam = new Map<string, Array<{ item: PlannerItem; index: number }>>();
    items.forEach((item, index) => {
      const list = byExam.get(item.examId);
      if (list) list.push({ item, index });
      else byExam.set(item.examId, [{ item, index }]);
    });
    const ordered: string[] = [];
    const seen = new Set<string>();
    selectedExamIds.forEach((id) => {
      if (byExam.has(id) && !seen.has(id)) {
        ordered.push(id);
        seen.add(id);
      }
    });
    byExam.forEach((_entries, id) => {
      if (!seen.has(id)) {
        ordered.push(id);
        seen.add(id);
      }
    });
    return ordered.map((examId) => ({ examId, entries: byExam.get(examId) ?? [] }));
  };

  const renderExamSubHeader = (firstItem: PlannerItem, count: number) => {
    const exam = exams.find((e) => e.id === firstItem.examId);
    const color = exam ? getExamMeta(exam).color : CATEGORY_META[firstItem.examCategory].color;
    return (
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '6px',
          minWidth: 0,
        }}
      >
        <span
          aria-hidden="true"
          style={{ width: '6px', height: '6px', borderRadius: '999px', background: color, flexShrink: 0 }}
        />
        <span
          className="mono"
          title={firstItem.examTitle}
          style={{
            fontSize: '9.5px',
            fontWeight: 700,
            letterSpacing: '0.08em',
            textTransform: 'uppercase',
            color: '#A1A1AA',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
            minWidth: 0,
          }}
        >
          {firstItem.examTitle}
        </span>
        <span className="mono" style={{ fontSize: '10px', color: '#52525B', flexShrink: 0 }}>
          {count}
        </span>
      </div>
    );
  };

  const renderExamGroups = (
    items: PlannerItem[],
    sourceDate: string | undefined,
    showEndLineAt: boolean
  ): ReactNode => {
    if (!multiExam) {
      return (
        <>
          {items.map((item, index) => renderCard(item, sourceDate, index))}
          {showEndLineAt && insertLine}
        </>
      );
    }
    const groups = groupItemsByExam(items);
    return (
      <>
        {groups.map((group, groupIndex) => {
          const first = group.entries[0];
          if (!first) return null;
          return (
            <div
              key={group.examId}
              style={{
                display: 'grid',
                gridTemplateColumns: 'minmax(0, 1fr)',
                gap: '6px',
                minWidth: 0,
                ...(groupIndex > 0
                  ? { borderTop: '1px solid rgba(255,255,255,0.06)', paddingTop: '10px', marginTop: '4px' }
                  : {}),
              }}
            >
              {renderExamSubHeader(first.item, group.entries.length)}
              {group.entries.map(({ item, index }) => renderCard(item, sourceDate, index, true))}
            </div>
          );
        })}
        {showEndLineAt && insertLine}
      </>
    );
  };

  const renderDayLane = (day: PlannerDay) => {
    const isOver = overDayDate === day.date;
    const showEndLine =
      drag !== null && day.items.length > 0 && insertDisplayIndex(day.date) === day.items.length;
    return (
      <section
        key={day.date}
        className={`stagger-item plan-day-lane plan-drop-zone${isOver ? ' plan-drop-zone--active' : ''}`}
        style={{ ['--i' as string]: day.offset } as CSSProperties}
        onDragOver={(e) => handleZoneDragOver(e, day.date, day.items.length)}
        onDragLeave={(e) => handleZoneDragLeave(e, day.date)}
        onDrop={(e) => handleZoneDrop(e, day.date, day.items.length)}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'baseline',
            justifyContent: 'space-between',
            gap: '8px',
            flexWrap: 'wrap',
          }}
        >
          <span style={{ fontSize: '12.5px', fontWeight: 600, color: '#F4F4F5' }}>
            {dayLabel(day.date, day.offset)}
            {day.offset < 2 && (
              <span className="mono" style={{ fontSize: '10.5px', fontWeight: 400, color: '#71717A' }}>
                {' · '}
                {shortDateLabel(day.date)}
              </span>
            )}
          </span>
          <span className="mono" style={{ fontSize: '10.5px', color: '#71717A' }}>
            {day.items.length} {day.items.length === 1 ? 'chapter' : 'chapters'}
          </span>
        </div>
        {day.exams.length > 0 && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
            {day.exams.map((exam) => {
              const cat = CATEGORY_META[exam.category];
              return (
                <button
                  key={exam.id}
                  type="button"
                  onClick={() => onOpenExam(exam.id)}
                  title={`${exam.title}${exam.time ? ` · ${exam.time}` : ''}`}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    maxWidth: '100%',
                    padding: '3px 8px',
                    borderRadius: '999px',
                    border: `1px solid ${cat.border}`,
                    background: cat.bg,
                    color: cat.color,
                    fontSize: '11px',
                    cursor: 'pointer',
                    textAlign: 'left',
                  }}
                >
                  <span
                    style={{
                      width: '6px',
                      height: '6px',
                      borderRadius: '999px',
                      background: cat.color,
                      flexShrink: 0,
                    }}
                  />
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {exam.title}
                  </span>
                  {exam.time && (
                    <span className="mono" style={{ fontSize: '10px', opacity: 0.8, flexShrink: 0 }}>
                      {exam.time}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: '6px', minWidth: 0 }}>
          {renderExamGroups(day.items, day.date, showEndLine)}
          {day.items.length === 0 && (
            <div
              className="mono"
              style={{
                fontSize: '11px',
                color: '#52525B',
                padding: '8px 2px',
                border: '1px dashed rgba(255,255,255,0.07)',
                borderRadius: '8px',
                textAlign: 'center',
              }}
            >
              Empty — drop chapters here
            </div>
          )}
        </div>
      </section>
    );
  };

  return (
    <div className="view-fade" style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: '16px', minWidth: 0 }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          flexWrap: 'wrap',
          gap: '12px',
        }}
      >
        <div style={{ minWidth: 0 }}>
          <h1
            className="serif"
            style={{ margin: '0 0 4px 0', fontSize: '28px', lineHeight: 1.12, fontWeight: 400, color: '#F4F4F5' }}
          >
            Study Plan
          </h1>
          <p style={{ margin: 0, fontSize: '12.5px', color: '#A1A1AA', lineHeight: 1.5 }}>
            {startOffset === 1
              ? 'After 3 PM — auto-spread starts tomorrow.'
              : 'Drag chapters between days · tap Move for quick actions.'}
          </p>
        </div>
        {selectedExamIds.length > 0 && (
          <div style={{ display: 'flex', gap: '8px', flexShrink: 0 }}>
            <button
              type="button"
              className="sleek-btn"
              style={quietButtonStyle}
              onClick={() => onAutoDistribute(selectedExamIds)}
              title="Auto-spread selected exams across their remaining days"
            >
              <Sparkles size={13} /> Auto-fill
            </button>
            <button
              type="button"
              className="sleek-btn"
              style={quietButtonStyle}
              onClick={() => onClearExamPlan(selectedExamIds)}
              title="Clear the saved plan for selected exams"
            >
              <Eraser size={13} /> Clear
            </button>
          </div>
        )}
      </div>

      <div>
        <div className="plan-exam-strip" role="group" aria-label="Select exams to plan">
          {stripExams.length === 0 ? (
            <span className="mono" style={{ fontSize: '11.5px', color: '#52525B', padding: '6px 2px' }}>
              No upcoming exams
            </span>
          ) : (
            stripExams.map((exam) => {
              const meta = getExamMeta(exam);
              const countdown = getCountdown(exam, now);
              const portionStats = getPortionStats(exam);
              const isSelected = selectedExamIds.includes(exam.id);
              return (
                <button
                  key={exam.id}
                  type="button"
                  draggable={!isSelected}
                  aria-pressed={isSelected}
                  onClick={() => toggleExam(exam.id)}
                  onDragStart={(e) => {
                    e.dataTransfer.effectAllowed = 'copyMove';
                    e.dataTransfer.setData('text/plain', `exam:${exam.id}`);
                    setDraggedExamId(exam.id);
                  }}
                  onDragEnd={() => {
                    setDraggedExamId(null);
                    setPlanAreaActive(false);
                  }}
                  title={`${exam.title} · ${exam.date}`}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '7px',
                    padding: '6px 11px',
                    borderRadius: '999px',
                    border: `1px solid ${isSelected ? meta.color : 'rgba(255,255,255,0.1)'}`,
                    background: isSelected ? meta.bg : 'rgba(255,255,255,0.03)',
                    color: isSelected ? '#F4F4F5' : '#A1A1AA',
                    fontSize: '12px',
                    cursor: isSelected ? 'pointer' : 'grab',
                    flexShrink: 0,
                    whiteSpace: 'nowrap',
                    boxShadow: isSelected ? `var(--specular), 0 0 0 1px ${meta.color}40` : 'var(--specular)',
                    transition:
                      'background-color 260ms var(--ease-out-expo), border-color 260ms var(--ease-out-expo), color 220ms ease, box-shadow 260ms var(--ease-out-expo), transform 220ms var(--ease-spring)',
                  }}
                >
                  <span
                    style={{
                      width: '7px',
                      height: '7px',
                      borderRadius: '999px',
                      background: meta.color,
                      flexShrink: 0,
                    }}
                  />
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '150px' }}>
                    {exam.title}
                  </span>
                  <span
                    className="mono"
                    style={{
                      fontSize: '10px',
                      color: meta.color,
                      background: 'rgba(0,0,0,0.25)',
                      padding: '1px 6px',
                      borderRadius: '999px',
                    }}
                  >
                    {countdown.badge}
                  </span>
                  <span className="mono" style={{ fontSize: '10.5px', color: '#71717A' }}>
                    {portionStats.done}/{portionStats.total}
                  </span>
                  {isSelected && <Check size={12} color={meta.color} />}
                </button>
              );
            })
          )}
        </div>
        <div className="plan-drag-hint mono" style={{ fontSize: '10.5px', color: '#52525B', marginTop: '6px' }}>
          Drag an exam onto the plan below to add it · drag cards between days
        </div>
      </div>

      {selectedExamIds.length === 0 ? (
        <div
          className="sleek-card"
          onDragOver={handleExamAreaDragOver}
          onDragLeave={handleExamAreaDragLeave}
          onDrop={handleExamAreaDrop}
          style={{
            padding: '36px 20px',
            textAlign: 'center',
            display: 'grid',
            justifyItems: 'center',
            gap: '10px',
            borderRadius: '12px',
            outline: planAreaActive ? '1px dashed rgba(96, 165, 250, 0.55)' : '1px dashed transparent',
            outlineOffset: '4px',
          }}
        >
          <CalendarDays size={22} color="#52525B" />
          <div className="serif" style={{ fontSize: '18px', lineHeight: 1.3, color: '#F4F4F5' }}>
            Pick an exam to start planning
          </div>
          <p style={{ margin: 0, fontSize: '12.5px', color: '#71717A', lineHeight: 1.55, maxWidth: '340px' }}>
            Click an exam chip above — or drag one here — then drag chapters between days to build your study plan.
          </p>
        </div>
      ) : (
        <div
          onDragOver={handleExamAreaDragOver}
          onDragLeave={handleExamAreaDragLeave}
          onDrop={handleExamAreaDrop}
          style={{
            display: 'grid',
            gap: '10px',
            borderRadius: '12px',
            outline: planAreaActive ? '1px dashed rgba(96, 165, 250, 0.55)' : '1px dashed transparent',
            outlineOffset: '6px',
            transition: 'outline-color 150ms ease',
          }}
        >
          {plan.carryOver.length > 0 && (
            <div
              className="sleek-card"
              style={{
                padding: '8px 12px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '10px',
                flexWrap: 'wrap',
              }}
            >
              <span style={{ fontSize: '12.5px', color: '#A1A1AA' }}>
                {plan.carryOver.length} {plan.carryOver.length === 1 ? 'chapter' : 'chapters'} from earlier days
              </span>
              <button
                type="button"
                className="sleek-btn"
                style={{ ...quietButtonStyle, padding: '5px 10px', fontSize: '11.5px' }}
                onClick={() => onMoveCarryOverToToday(selectedExamIds)}
              >
                Move to Today
              </button>
            </div>
          )}

          <section
            className={`sleek-card plan-drop-zone${overUnscheduled ? ' plan-drop-zone--active' : ''}`}
            onDragOver={(e) => handleZoneDragOver(e, undefined, plan.unscheduled.length)}
            onDragLeave={(e) => handleZoneDragLeave(e, undefined)}
            onDrop={(e) => handleZoneDrop(e, undefined, plan.unscheduled.length)}
            style={{ padding: '10px 12px', borderRadius: '10px' }}
          >
            <button
              type="button"
              onClick={() => setUnscheduledOverride(!unscheduledOpen)}
              aria-expanded={unscheduledOpen}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                width: '100%',
                background: 'none',
                border: 'none',
                padding: 0,
                cursor: 'pointer',
                color: 'inherit',
              }}
            >
              <span style={{ fontSize: '12px', fontWeight: 600, color: '#A1A1AA' }}>
                Unscheduled{' '}
                <span className="mono" style={{ fontSize: '11px', fontWeight: 400, color: '#71717A' }}>
                  ({plan.unscheduled.length})
                </span>
              </span>
              <ChevronDown
                size={15}
                color="#71717A"
                style={{
                  transition: 'transform 260ms var(--ease-out-expo)',
                  transform: unscheduledOpen ? 'rotate(180deg)' : 'rotate(0deg)',
                  flexShrink: 0,
                }}
              />
            </button>
            <div className="accordion" data-open={unscheduledOpen}>
              <div className="accordion-inner">
                <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: '6px', marginTop: '8px', minWidth: 0 }}>
                  {plan.unscheduled.length === 0 ? (
                    <span className="mono" style={{ fontSize: '11px', color: '#52525B', padding: '6px 2px' }}>
                      Nothing parked — drag a chapter here to unschedule it.
                    </span>
                  ) : (
                    renderExamGroups(
                      plan.unscheduled,
                      undefined,
                      drag !== null && insertDisplayIndex(undefined) === plan.unscheduled.length
                    )
                  )}
                </div>
              </div>
            </div>
          </section>

          <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: '10px', minWidth: 0 }}>
            {visibleDays.map((day) => renderDayLane(day))}
          </div>

          {plan.days.length > 14 && (
            <button
              type="button"
              className="sleek-btn"
              style={{ ...quietButtonStyle, justifySelf: 'center', padding: '6px 14px' }}
              onClick={() => setShowAllDays((value) => !value)}
            >
              {showAllDays ? 'Show less' : `Show all ${plan.days.length} days`}
            </button>
          )}
        </div>
      )}

      <section
        className="sleek-card"
        style={{ padding: '12px 14px', borderRadius: '10px', display: 'grid', gap: 0 }}
      >
        <button
          type="button"
          onClick={() => setEffortOpen((value) => !value)}
          aria-expanded={effortOpen}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '10px',
            width: '100%',
            background: 'none',
            border: 'none',
            padding: 0,
            cursor: 'pointer',
            color: 'inherit',
            fontSize: '12.5px',
            textAlign: 'left',
          }}
        >
          <span style={{ color: '#A1A1AA' }}>
            Effort · Today{' '}
            <span className="mono" style={{ color: '#F4F4F5', fontWeight: 600 }}>
              {formatDuration(stats.todaySeconds)}
            </span>{' '}
            · {stats.todayQuestions} Qs · {stats.streakDays}d streak
          </span>
          <ChevronDown
            size={15}
            color="#71717A"
            style={{
              transition: 'transform 260ms var(--ease-out-expo)',
              transform: effortOpen ? 'rotate(180deg)' : 'rotate(0deg)',
              flexShrink: 0,
            }}
          />
        </button>
        <div className="accordion" data-open={effortOpen}>
          <div className="accordion-inner">
          <div style={{ display: 'grid', gap: '12px', paddingTop: effortOpen ? '12px' : 0 }}>
            {sessions.length === 0 ? (
              <p style={{ margin: 0, fontSize: '12.5px', color: '#71717A', lineHeight: 1.55 }}>
                No sessions logged yet — start a chapter above to log time and questions.
              </p>
            ) : (
              <>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  {stats.bySubject.map((row) => {
                    const meta = SUBJECT_META[row.subject];
                    const hasEffort = row.seconds > 0 || row.questions > 0;
                    return (
                      <div
                        key={row.subject}
                        style={{
                          display: 'grid',
                          gridTemplateColumns: '10px minmax(0, 1fr) auto auto',
                          alignItems: 'center',
                          gap: '10px',
                          fontSize: '12.5px',
                          opacity: hasEffort ? 1 : 0.55,
                        }}
                      >
                        <span style={{ width: '7px', height: '7px', borderRadius: '999px', background: meta.color }} />
                        <span
                          style={{
                            color: '#D4D4D8',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {meta.label}
                        </span>
                        <span className="mono" style={{ color: '#F4F4F5', fontWeight: 600 }}>
                          {formatDuration(row.seconds)}
                        </span>
                        <span className="mono" style={{ color: '#71717A', minWidth: '52px', textAlign: 'right' }}>
                          {row.questions} Qs
                        </span>
                      </div>
                    );
                  })}
                </div>
                {stats.recent.length > 0 && (
                  <div
                    style={{
                      borderTop: '1px solid rgba(255,255,255,0.06)',
                      paddingTop: '10px',
                      display: 'grid',
                      gap: '6px',
                    }}
                  >
                    <span className="mono" style={{ fontSize: '10px', letterSpacing: '0.08em', color: '#71717A' }}>
                      RECENT SESSIONS
                    </span>
                    {stats.recent.map((session) => {
                      const meta = SUBJECT_META[session.subject];
                      return (
                        <div
                          key={session.id}
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            gap: '10px',
                            flexWrap: 'wrap',
                            fontSize: '12.5px',
                          }}
                        >
                          <span
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '8px',
                              minWidth: 0,
                              flex: '1 1 180px',
                            }}
                          >
                            <span
                              style={{
                                width: '7px',
                                height: '7px',
                                borderRadius: '999px',
                                background: meta.color,
                                flexShrink: 0,
                              }}
                            />
                            <span
                              style={{
                                color: '#F4F4F5',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                whiteSpace: 'nowrap',
                              }}
                            >
                              {session.chapterName}
                            </span>
                          </span>
                          <span className="mono" style={{ fontSize: '11.5px', color: '#A1A1AA', whiteSpace: 'nowrap' }}>
                            {formatDuration(session.seconds)} · {session.questions} Qs ·{' '}
                            {relativeDayLabel(session.endedAt, now)}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </>
            )}
          </div>
          </div>
        </div>
      </section>

      {moveState && (
        <div className="plan-move-sheet-backdrop" onClick={() => setMoveState(null)}>
          <div
            className="plan-move-sheet"
            role="dialog"
            aria-modal="true"
            aria-label="Move chapter"
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '10px' }}>
              <div style={{ minWidth: 0, flex: '1 1 auto' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '7px', flexWrap: 'wrap' }}>
                  <span
                    className="mono"
                    style={{
                      fontSize: '9.5px',
                      fontWeight: 700,
                      letterSpacing: '0.06em',
                      color: SUBJECT_META[moveState.item.subject].color,
                      background: `${SUBJECT_META[moveState.item.subject].color}1A`,
                      border: `1px solid ${SUBJECT_META[moveState.item.subject].color}33`,
                      borderRadius: '6px',
                      padding: '2px 6px',
                    }}
                  >
                    {SUBJECT_META[moveState.item.subject].short}
                  </span>
                  <span
                    className="mono"
                    style={{
                      fontSize: '10px',
                      color: CATEGORY_META[moveState.item.examCategory].color,
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                      maxWidth: '180px',
                    }}
                  >
                    {moveState.item.examTitle}
                  </span>
                </div>
                <div
                  className="serif"
                  title={moveState.item.chapterName}
                  style={{
                    fontSize: '17px',
                    lineHeight: 1.3,
                    color: '#F4F4F5',
                    marginTop: '6px',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {moveState.item.chapterName}
                </div>
                <div className="mono" style={{ fontSize: '10.5px', color: '#71717A', marginTop: '3px' }}>
                  {STAGE_META[moveState.item.stage].label} ·{' '}
                  {moveState.sourceDate === undefined
                    ? 'Currently unscheduled'
                    : `Currently · ${shortDateLabel(moveState.sourceDate)}`}
                </div>
              </div>
              <button
                type="button"
                aria-label="Close"
                title="Close"
                onClick={() => setMoveState(null)}
                style={ghostIconButton}
              >
                <X size={14} />
              </button>
            </div>

            {moveState.sourceDate !== undefined && (
              <>
                <div style={{ display: 'flex', gap: '8px', marginTop: '14px' }}>
                  <button
                    type="button"
                    className="sleek-btn"
                    disabled={!moveDay || moveState.sourceIndex <= 0}
                    onClick={() => moveWithinDay(-1)}
                    style={{ ...quietButtonStyle, flex: 1, justifyContent: 'center', opacity: !moveDay || moveState.sourceIndex <= 0 ? 0.45 : 1 }}
                  >
                    <ArrowUp size={13} /> Move up
                  </button>
                  <button
                    type="button"
                    className="sleek-btn"
                    disabled={!moveDay || moveState.sourceIndex >= moveDay.items.length - 1}
                    onClick={() => moveWithinDay(1)}
                    style={{
                      ...quietButtonStyle,
                      flex: 1,
                      justifyContent: 'center',
                      opacity: !moveDay || moveState.sourceIndex >= moveDay.items.length - 1 ? 0.45 : 1,
                    }}
                  >
                    <ArrowDown size={13} /> Move down
                  </button>
                </div>
                <button
                  type="button"
                  className="sleek-btn"
                  onClick={sheetMoveToUnscheduled}
                  style={{ ...quietButtonStyle, width: '100%', justifyContent: 'center', marginTop: '8px' }}
                >
                  Move to Unscheduled
                </button>
              </>
            )}

            <span
              className="mono"
              style={{
                display: 'block',
                fontSize: '10px',
                letterSpacing: '0.08em',
                color: '#71717A',
                marginTop: '16px',
              }}
            >
              MOVE TO DAY
            </span>
            <div style={{ display: 'grid', gap: '4px', marginTop: '6px' }}>
              {plan.days.map((day) => {
                const isCurrent = day.date === moveState.sourceDate;
                return (
                  <button
                    key={day.date}
                    type="button"
                    onClick={() => sheetMoveToDay(day.date, day.items.length)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                      width: '100%',
                      padding: '9px 11px',
                      borderRadius: '8px',
                      border: `1px solid ${isCurrent ? 'rgba(96, 165, 250, 0.4)' : 'rgba(255,255,255,0.07)'}`,
                      background: isCurrent ? 'rgba(96, 165, 250, 0.08)' : 'rgba(255,255,255,0.025)',
                      color: '#E4E4E7',
                      fontSize: '13px',
                      cursor: 'pointer',
                      textAlign: 'left',
                    }}
                  >
                    <span style={{ flex: '1 1 auto', minWidth: 0 }}>
                      <span style={{ fontWeight: 600 }}>{dayLabel(day.date, day.offset)}</span>
                      {day.offset < 2 && (
                        <span className="mono" style={{ fontSize: '10.5px', fontWeight: 400, color: '#71717A' }}>
                          {' · '}
                          {shortDateLabel(day.date)}
                        </span>
                      )}
                    </span>
                    <span className="mono" style={{ fontSize: '10.5px', color: '#71717A', flexShrink: 0 }}>
                      {day.items.length} {day.items.length === 1 ? 'chapter' : 'chapters'}
                    </span>
                    {isCurrent ? (
                      <span
                        className="mono"
                        style={{
                          fontSize: '9px',
                          letterSpacing: '0.05em',
                          color: '#60A5FA',
                          border: '1px solid rgba(96, 165, 250, 0.35)',
                          padding: '1px 6px',
                          borderRadius: '999px',
                          flexShrink: 0,
                        }}
                      >
                        CURRENT
                      </span>
                    ) : (
                      <Check size={13} color="#52525B" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default PlanView;
