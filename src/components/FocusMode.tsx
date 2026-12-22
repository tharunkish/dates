import React, { useEffect, useMemo, useState } from 'react';
import { X, Clock, MapPin, Target, Play, Pause, RotateCcw, Crosshair } from 'lucide-react';
import type { ChapterItem, ChapterStage, ExamEntry, SubjectKey } from '../types';
import {
  STAGE_META,
  SUBJECT_LABELS,
  formatReadableDate,
  getChapterStage,
  getCountdown,
  getExamMeta,
  getPacing,
  getPortionStats,
  isChapterStale,
} from '../utils/examUtils';

interface FocusModeProps {
  exam: ExamEntry;
  onClose: () => void;
  onSetStage: (examId: string, subject: SubjectKey, chapterId: string, stage: ChapterStage) => void;
}

const SUBJECTS: Array<{ key: SubjectKey; color: string }> = [
  { key: 'physics', color: '#38BDF8' },
  { key: 'chemistry', color: '#34D399' },
  { key: 'maths', color: '#FB923C' },
  { key: 'cs', color: '#A78BFA' },
  { key: 'english', color: '#F472B6' },
];

const TIMER_PRESETS = [25, 50, 90];

export const FocusMode: React.FC<FocusModeProps> = ({
  exam,
  onClose,
  onSetStage,
}) => {
  const [tick, setTick] = useState(() => new Date());
  const [remainingOnly, setRemainingOnly] = useState(false);

  const [timerMins, setTimerMins] = useState(25);
  const [running, setRunning] = useState(false);
  const [finished, setFinished] = useState(false);
  const [endsAt, setEndsAt] = useState<number | null>(null);
  const [remainingMs, setRemainingMs] = useState(25 * 60 * 1000);

  useEffect(() => {
    const id = setInterval(() => setTick(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (!running || endsAt === null) return;
    const id = setInterval(() => {
      const diff = endsAt - Date.now();
      if (diff <= 0) {
        setRemainingMs(0);
        setRunning(false);
        setEndsAt(null);
        setFinished(true);
      } else {
        setRemainingMs(diff);
      }
    }, 250);
    return () => clearInterval(id);
  }, [running, endsAt]);

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  const startTimer = () => {
    setFinished(false);
    setEndsAt(Date.now() + remainingMs);
    setRunning(true);
  };
  const pauseTimer = () => {
    if (endsAt !== null) setRemainingMs(Math.max(0, endsAt - Date.now()));
    setRunning(false);
    setEndsAt(null);
  };
  const resetTimer = (mins: number) => {
    setRunning(false);
    setEndsAt(null);
    setFinished(false);
    setRemainingMs(mins * 60 * 1000);
  };

  const meta = getExamMeta(exam);
  const cd = getCountdown(exam, tick);
  const stats = getPortionStats(exam);
  const pacing = getPacing(exam, tick);
  const seconds = Math.floor((cd.diffMs % 60000) / 1000);

  const timerLabel = (() => {
    const totalSec = Math.ceil(remainingMs / 1000);
    const m = Math.floor(totalSec / 60);
    const sec = totalSec % 60;
    return `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
  })();

  const groups = useMemo(
    () =>
      SUBJECTS.map(({ key, color }) => {
        const rank = (s: ChapterStage) =>
          s === 'none' ? 0 : s === 'theory' ? 1 : s === 'practice' ? 2 : 3;
        const chapters = [...(exam.portions[key] ?? [])].sort(
          (a, b) => rank(getChapterStage(a)) - rank(getChapterStage(b))
        );
        const visible = remainingOnly
          ? chapters.filter((c) => getChapterStage(c) !== 'revised')
          : chapters;
        return {
          key,
          color,
          label: SUBJECT_LABELS[key],
          all: chapters,
          visible,
          done: chapters.filter((c) => getChapterStage(c) === 'revised').length,
        };
      }).filter((g) => g.all.length > 0),
    [exam, remainingOnly]
  );

  const renderChapter = (subj: SubjectKey, color: string, ch: ChapterItem) => {
    void color;
    const stale = isChapterStale(ch, tick);
    const done = getChapterStage(ch) === 'revised';
    const stage = getChapterStage(ch);
    return (
      <div key={ch.id} style={{ display: 'flex', alignItems: 'stretch', gap: '6px' }}>
        <button
          onClick={() => onSetStage(exam.id, subj, ch.id, done ? 'none' : 'revised')}
          style={{
            flex: 1,
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            background: 'none',
            border: 'none',
            padding: '7px 4px',
            cursor: 'pointer',
            textAlign: 'left',
            color: done ? '#71717A' : '#F4F4F5',
            textDecoration: done ? 'line-through' : 'none',
            fontSize: '13.5px',
            minWidth: 0,
          }}
        >
          <span
            style={{
              width: '16px',
              height: '16px',
              borderRadius: '5px',
              border: `1px solid ${done ? '#34D399' : 'rgba(255,255,255,0.24)'}`,
              background: done ? 'rgba(52,211,153,0.18)' : 'transparent',
              color: '#34D399',
              fontSize: '10px',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            {done ? '\u2713' : ''}
          </span>
          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{ch.name}</span>
          {stage !== 'none' && stage !== 'revised' && (
            <span
              className="mono"
              style={{
                fontSize: '9px',
                padding: '2px 6px',
                borderRadius: '999px',
                background: STAGE_META[stage].bg,
                color: STAGE_META[stage].color,
                border: `1px solid ${STAGE_META[stage].border}`,
                flexShrink: 0,
              }}
            >
              {STAGE_META[stage].label.toUpperCase()}
            </span>
          )}
          {stale && (
            <span className="mono" style={{ fontSize: '9px', color: '#FBBF24', flexShrink: 0 }}>
              STALE
            </span>
          )}
        </button>
      </div>
    );
  };

  return (
    <div
      className="view-fade"
      role="dialog"
      aria-modal="true"
      aria-label={`Focus mode: ${exam.title}`}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 80,
        background: 'rgba(5, 5, 6, 0.97)',
        backdropFilter: 'blur(20px)',
        overflowY: 'auto',
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: '640px',
          margin: '0 auto',
          padding: '28px 24px 48px',
          display: 'flex',
          flexDirection: 'column',
          gap: '22px',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
            <Crosshair size={14} color={meta.color} />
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
            <span className="mono" style={{ fontSize: '10px', color: '#71717A', letterSpacing: '0.08em' }}>
              FOCUS MODE
            </span>
          </span>
          <button className="sleek-btn" onClick={onClose}>
            <X size={13} /> Exit Focus (Esc)
          </button>
        </div>

        <div>
          <div
            className="mono"
            style={{
              fontSize: 'clamp(36px, 7vw, 54px)',
              fontWeight: 600,
              lineHeight: 1,
              letterSpacing: '-0.04em',
              color: cd.isPast ? '#71717A' : '#F4F4F5',
            }}
          >
            {cd.isPast
              ? 'Passed'
              : `${cd.days}d ${String(cd.hours).padStart(2, '0')}h ${String(cd.minutes).padStart(2, '0')}m ${String(seconds).padStart(2, '0')}s`}
          </div>
          <h1
            className="serif"
            style={{ margin: '10px 0 10px', fontSize: '32px', lineHeight: 1.12, fontWeight: 400, color: '#F4F4F5' }}
          >
            {exam.title}
          </h1>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '5px', fontSize: '12.5px', color: '#A1A1AA' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '7px' }}>
              <Clock size={12} color="#71717A" /> {formatReadableDate(exam.date)}
              {exam.time ? ` \u00b7 ${exam.time}` : ''}
            </span>
            {exam.venue && (
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '7px' }}>
                <MapPin size={12} color="#71717A" /> {exam.venue}
              </span>
            )}
            {exam.targetScore && (
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '7px' }}>
                <Target size={12} color="#71717A" /> Target {exam.targetScore}
              </span>
            )}
          </div>
          {exam.notes && <p style={{ fontSize: '13px', color: '#A1A1AA', margin: '10px 0 0', whiteSpace: 'pre-wrap' }}>{exam.notes}</p>}
        </div>

        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', color: '#A1A1AA', marginBottom: '8px' }}>
            <span>Syllabus</span>
            <span className="mono">
              {stats.done} of {stats.total} ({stats.pct}%)
            </span>
          </div>
          <div style={{ height: '5px', background: 'rgba(255,255,255,0.08)', borderRadius: '999px', overflow: 'hidden' }}>
            <div style={{ height: '100%', width: `${stats.pct}%`, background: meta.color, transition: 'width 0.3s ease' }} />
          </div>
          {!cd.isPast && (
            <div
              className="mono"
              style={{
                marginTop: '8px',
                fontSize: '11px',
                color: pacing.isBehind ? '#FB7185' : '#71717A',
              }}
            >
              {pacing.remaining === 0
                ? 'Syllabus complete'
                : `${pacing.remaining} left in ${pacing.daysLeft}d \u00b7 need ~${pacing.perDay}/day${pacing.isBehind ? ' \u00b7 BEHIND PACE' : ''}`}
            </div>
          )}
        </div>

        <div className="sleek-card" style={{ padding: '16px 18px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
          <div>
            <div className="mono" style={{ fontSize: '9px', letterSpacing: '0.1em', color: '#71717A' }}>SESSION</div>
            <div className="mono" style={{ fontSize: '28px', fontWeight: 600, color: finished ? '#34D399' : '#F4F4F5', lineHeight: 1.1 }}>
              {finished ? 'Done' : timerLabel}
            </div>
            {finished && <div style={{ fontSize: '11px', color: '#A1A1AA' }}>Take a break, then reset.</div>}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
            {TIMER_PRESETS.map((m) => (
              <button
                key={m}
                className="sleek-btn mono"
                onClick={() => { setTimerMins(m); resetTimer(m); }}
                style={{
                  padding: '5px 9px',
                  fontSize: '11px',
                  borderColor: timerMins === m ? meta.color : undefined,
                  color: timerMins === m ? meta.color : '#A1A1AA',
                }}
              >
                {m}m
              </button>
            ))}
            {running ? (
              <button className="sleek-btn" onClick={pauseTimer} style={{ padding: '6px 10px', fontSize: '12px' }}>
                <Pause size={13} /> Pause
              </button>
            ) : (
              <button className="sleek-btn" onClick={startTimer} disabled={remainingMs === 0} style={{ padding: '6px 10px', fontSize: '12px', opacity: remainingMs === 0 ? 0.5 : 1 }}>
                <Play size={13} /> Start
              </button>
            )}
            <button className="sleek-btn" onClick={() => resetTimer(timerMins)} style={{ padding: '6px 8px' }} aria-label="Reset timer">
              <RotateCcw size={13} />
            </button>
          </div>
        </div>

        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
            <span style={{ fontSize: '12px', fontWeight: 600, color: '#A1A1AA' }}>Chapters</span>
            <button
              className="sleek-btn mono"
              onClick={() => setRemainingOnly((v) => !v)}
              style={{ padding: '4px 8px', fontSize: '10px', color: remainingOnly ? meta.color : '#71717A', borderColor: remainingOnly ? meta.color : undefined }}
            >
              REMAINING ONLY
            </button>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            {groups.map((g) => (
              <div key={g.key} className="sleek-card" style={{ padding: '12px 14px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: '6px' }}>
                  <span className="mono" style={{ fontSize: '10px', letterSpacing: '0.08em', color: g.color, fontWeight: 600 }}>
                    {g.label}
                  </span>
                  <span className="mono" style={{ fontSize: '10px', color: '#71717A' }}>
                    {g.done}/{g.all.length}
                  </span>
                </div>
                {g.visible.length === 0 ? (
                  <div style={{ fontSize: '12px', color: '#71717A', padding: '4px 0' }}>All done</div>
                ) : (
                  g.visible.map((ch) => renderChapter(g.key, g.color, ch))
                )}
              </div>
            ))}
            {groups.length === 0 && (
              <div className="sleek-card" style={{ padding: '16px', fontSize: '13px', color: '#A1A1AA' }}>
                No chapters on this exam yet.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default FocusMode;