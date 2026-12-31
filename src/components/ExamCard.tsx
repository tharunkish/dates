import React, { useState } from 'react';
import { ArrowUpRight, ChevronDown, Flag } from 'lucide-react';
import type { ChapterStage, ExamEntry, SubjectKey } from '../types';
import {
  STAGE_META,
  SUBJECT_LABELS,
  SUBJECT_META,
  SUBJECT_ORDER,
  cycleStage,
  getChapterInsights,
  getChapterStage,
  getCountdown,
  getDayNumber,
  getExamMeta,
  getPacing,
  getSubjectProgress,
  getWeekdayShort,
  isChapterStale,
} from '../utils/examUtils';
import { ChapterIndicators } from './ChapterRow';
import { StagePill } from './StageControl';

interface ExamCardProps {
  exam: ExamEntry;
  now: Date;
  isMobile: boolean;
  isKeyboardFocused: boolean;
  isSameDayAsPrev: boolean;
  isSameDayAsNext: boolean;
  index?: number;
  onOpen: () => void;
  onSetStage: (subject: SubjectKey, chapterId: string, stage: ChapterStage) => void;
}

const stop = (e: React.MouseEvent) => e.stopPropagation();

function Chip({
  children,
  color,
  bg,
  border,
}: {
  children: React.ReactNode;
  color: string;
  bg: string;
  border: string;
}) {
  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '5px',
        fontSize: '11px',
        padding: '3px 8px',
        borderRadius: '999px',
        background: bg,
        color,
        border: `1px solid ${border}`,
        whiteSpace: 'nowrap',
        boxShadow: 'var(--specular)',
        transition:
          'background-color 0.24s var(--ease-out-expo), border-color 0.24s var(--ease-out-expo), transform 0.22s var(--ease-spring)',
      }}
    >
      {children}
    </span>
  );
}

function ReadinessRing({
  pct,
  label,
  color,
}: {
  pct: number;
  label: string;
  color: string;
}) {
  const size = 42;
  const stroke = 3;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px' }}>
      <div style={{ position: 'relative', width: size, height: size }}>
        <svg width={size} height={size} style={{ transform: 'rotate(-90deg)' }}>
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke="rgba(255,255,255,0.08)"
            strokeWidth={stroke}
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke={color}
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={c}
            strokeDashoffset={c * (1 - Math.max(0, Math.min(100, pct)) / 100)}
            style={{ transition: 'stroke-dashoffset 0.6s var(--ease-out-expo)' }}
          />
        </svg>
        <span
          className="mono"
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: '10px',
            fontWeight: 600,
            color: '#F4F4F5',
          }}
        >
          {pct}%
        </span>
      </div>
      <span className="mono" style={{ fontSize: '10.5px', color: '#A1A1AA' }}>
        {label}
      </span>
    </div>
  );
}

export const ExamCard: React.FC<ExamCardProps> = ({
  exam,
  now,
  isMobile,
  isKeyboardFocused,
  isSameDayAsPrev,
  isSameDayAsNext,
  index,
  onOpen,
  onSetStage,
}) => {
  const [showSyllabus, setShowSyllabus] = useState(false);

  const meta = getExamMeta(exam);
  const cd = getCountdown(exam, now);
  const pacing = getPacing(exam, now);
  const insights = getChapterInsights(exam, now);
  const subjectProgress = getSubjectProgress(exam);

  const isDeadline = exam.category === 'DEADLINE';
  const hasChapters = insights.total > 0;
  const allChapters = SUBJECT_ORDER.flatMap((s) => exam.portions[s] ?? []);
  const isFullSyllabus =
    allChapters.length > 0 && allChapters.every((c) => c.name.toUpperCase() === 'FULL SYLLABUS');
  const hasRangeInVenue = Boolean(exam.venue && /\d{2}:\d{2}/.test(exam.venue));
  const isUrgent = !cd.isPast && cd.diffMs < 48 * 60 * 60 * 1000;

  const result = exam.result;
  const resultPct = result && result.outOf > 0 ? Math.round((result.score / result.outOf) * 100) : 0;
  const resultRingColor =
    resultPct >= 75 ? '#34D399' : resultPct >= 50 ? '#FBBF24' : '#FB7185';

  const countdownPill = (
    <span
      className="mono"
      style={{
        fontSize: '11.5px',
        fontWeight: 600,
        padding: '1px 7px',
        borderRadius: '6px',
        background: cd.isPast
          ? 'rgba(255,255,255,0.04)'
          : isUrgent
          ? 'rgba(248, 113, 113, 0.15)'
          : 'rgba(255, 255, 255, 0.05)',
        color: cd.isPast ? '#71717A' : isUrgent ? '#F87171' : '#A1A1AA',
        border: '1px solid var(--hairline)',
        boxShadow: 'var(--specular)',
        transition:
          'background-color 0.24s var(--ease-out-expo), border-color 0.24s var(--ease-out-expo), color 0.22s var(--ease-out-expo), transform 0.22s var(--ease-spring)',
      }}
    >
      {cd.badge}
    </span>
  );

  const renderChapterRow = (subject: SubjectKey, chapId: string) => {
    const chap = (exam.portions[subject] ?? []).find((c) => c.id === chapId);
    if (!chap) return null;
    const stale = isChapterStale(chap, now);
    const stage = getChapterStage(chap);
    return (
      <div key={chap.id} style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '3px 0' }}>
        <StagePill
          stage={stage}
          onClick={() => onSetStage(subject, chap.id, cycleStage(getChapterStage(chap)))}
        />
        {stale && (
          <span
            title="Due for revision"
            aria-label="Due for revision"
            style={{ color: '#FBBF24', fontSize: '12px', flexShrink: 0 }}
          >
            ↻
          </span>
        )}
        <button
          type="button"
          onClick={(e) => {
            stop(e);
            onOpen();
          }}
          style={{
            background: 'none',
            border: 'none',
            color: stage === 'revised' ? (stale ? '#FBBF24' : '#71717A') : '#E4E4E7',
            cursor: 'pointer',
            textAlign: 'left',
            fontSize: '12.5px',
            fontFamily: 'var(--font-sans)',
            padding: 0,
            flex: 1,
            minWidth: 0,
            transition:
              'color 0.22s var(--ease-out-expo), transform 0.22s var(--ease-spring), opacity 0.18s var(--ease-out-expo)',
          }}
        >
          {chap.name}
        </button>
        <ChapterIndicators chapter={chap} />
      </div>
    );
  };

  return (
    <div
      className="timeline-row stagger-item"
      onClick={onOpen}
      style={{
        opacity: cd.isPast ? 0.8 : 1,
        outline: isKeyboardFocused ? '1px solid rgba(255,255,255,0.35)' : 'none',
        background: isKeyboardFocused ? 'rgba(255,255,255,0.04)' : undefined,
        transition:
          'background-color 0.24s var(--ease-out-expo), border-color 0.24s var(--ease-out-expo), outline-color 0.24s var(--ease-out-expo)',
        boxShadow: isKeyboardFocused ? 'var(--specular)' : undefined,
        animationFillMode: 'backwards',
        ['--i' as string]: index ?? 0,
      } as React.CSSProperties}
    >
      {/* Date Column (Fixed 84px, same-day connector) */}
      <div style={{ position: 'relative' }}>
        {isSameDayAsPrev && (
          <div
            style={{
              position: 'absolute',
              left: '10px',
              top: '-18px',
              height: '16px',
              width: '1px',
              background: 'rgba(255,255,255,0.2)',
            }}
          />
        )}
        {!isSameDayAsPrev ? (
          <div style={{ display: 'flex', alignItems: 'baseline', gap: '6px' }}>
            <span className="mono" style={{ fontSize: '20px', fontWeight: 600, color: '#F4F4F5' }}>
              {getDayNumber(exam.date)}
            </span>
            <span className="mono" style={{ fontSize: '11px', color: '#71717A', textTransform: 'uppercase' }}>
              {getWeekdayShort(exam.date)}
            </span>
          </div>
        ) : (
          <div className="mono" style={{ fontSize: '10.5px', color: '#71717A', paddingLeft: '4px' }}>
            ↳ {exam.time ?? ''}
          </div>
        )}
        <span
          style={{
            display: 'inline-block',
            marginTop: '6px',
            background: meta.bg,
            color: meta.color,
            border: `1px solid ${meta.border}`,
            borderRadius: '5px',
            padding: '2px 7px',
            fontSize: '11px',
            fontWeight: 600,
            boxShadow: 'var(--specular)',
            transition:
              'background-color 0.24s var(--ease-out-expo), border-color 0.24s var(--ease-out-expo), transform 0.22s var(--ease-spring)',
          }}
        >
          {meta.label}
        </span>
        {isSameDayAsNext && (
          <div
            style={{
              position: 'absolute',
              left: '10px',
              bottom: '-18px',
              height: '14px',
              width: '1px',
              background: 'rgba(255,255,255,0.2)',
            }}
          />
        )}
      </div>

      {/* Main Info Column */}
      <div style={{ minWidth: 0 }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            gap: '10px',
          }}
        >
          <div
            style={{
              fontSize: '15.5px',
              fontWeight: 600,
              letterSpacing: '-0.015em',
              color: '#F4F4F5',
              marginBottom: '4px',
              minWidth: 0,
            }}
          >
            {exam.title}
          </div>
          {isMobile && countdownPill}
        </div>

        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: '8px',
            fontSize: '12.5px',
            color: '#A1A1AA',
            marginBottom: '10px',
          }}
        >
          {exam.time && !hasRangeInVenue && (
            <span className="mono" style={{ fontSize: '12px' }}>
              {exam.time}
            </span>
          )}
          {exam.venue && (
            <span>{exam.time && !hasRangeInVenue ? `· ${exam.venue}` : exam.venue}</span>
          )}
          {exam.targetScore && <span>· Target {exam.targetScore}</span>}
        </div>

        {isDeadline ? (
          exam.notes && (
            <div style={{ fontSize: '12px', color: '#A1A1AA' }}>{exam.notes}</div>
          )
        ) : !hasChapters ? (
          !cd.isPast && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
              <span style={{ fontSize: '12px', color: '#71717A' }}>No chapters added</span>
              <button
                type="button"
                className="sleek-btn"
                style={{ padding: '5px 10px', fontSize: '11.5px' }}
                onClick={(e) => {
                  stop(e);
                  onOpen();
                }}
              >
                Add syllabus
              </button>
            </div>
          )
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '9px' }}>
            {/* Segmented subject progress */}
            {!isFullSyllabus && (
              <div>
                <div style={{ display: 'flex', gap: '3px' }}>
                  {subjectProgress.map((row) => {
                    const subjectMeta = SUBJECT_META[row.subject];
                    return (
                      <div
                        key={row.subject}
                        style={{
                          flex: row.total,
                          height: '6px',
                          background: 'rgba(255,255,255,0.06)',
                          borderRadius: '999px',
                          overflow: 'hidden',
                        }}
                      >
                        <div
                          style={{
                            height: '100%',
                            width: `${row.pct}%`,
                            background: subjectMeta.color,
                            borderRadius: '999px',
                            boxShadow: 'var(--specular)',
                            transition: 'width 0.6s var(--ease-out-expo)',
                          }}
                        />
                      </div>
                    );
                  })}
                </div>
                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    gap: '10px',
                    marginTop: '6px',
                  }}
                >
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
                    {subjectProgress.map((row) => {
                      const subjectMeta = SUBJECT_META[row.subject];
                      return (
                        <span
                          key={row.subject}
                          className="mono"
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '5px',
                            fontSize: '10.5px',
                            color: '#A1A1AA',
                          }}
                        >
                          <span
                            style={{
                              width: '6px',
                              height: '6px',
                              borderRadius: '999px',
                              background: subjectMeta.color,
                              display: 'inline-block',
                            }}
                          />
                          {subjectMeta.short} {row.done}/{row.total}
                        </span>
                      );
                    })}
                  </div>
                  <span className="mono" style={{ fontSize: '11px', color: '#F4F4F5', marginLeft: 'auto' }}>
                    {insights.done}/{insights.total} · {insights.pct}%
                  </span>
                </div>
              </div>
            )}

            {isFullSyllabus && (
              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px' }}>
                <span
                  className="mono"
                  style={{
                    display: 'inline-block',
                    fontSize: '10.5px',
                    padding: '2px 8px',
                    borderRadius: '5px',
                    background: 'rgba(255, 255, 255, 0.05)',
                    border: '1px solid var(--hairline)',
                    color: '#A1A1AA',
                    boxShadow: 'var(--specular)',
                    transition:
                      'background-color 0.24s var(--ease-out-expo), border-color 0.24s var(--ease-out-expo), transform 0.22s var(--ease-spring)',
                  }}
                >
                  Full syllabus
                </span>
                <span className="mono" style={{ fontSize: '11px', color: '#F4F4F5' }}>
                  {insights.done}/{insights.total} · {insights.pct}%
                </span>
              </div>
            )}

            {/* Result summary (past) or insight chips (upcoming) */}
            {cd.isPast ? (
              result ? (
                <div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px' }}>
                    <span className="mono" style={{ fontSize: '18px', fontWeight: 600, color: '#F4F4F5' }}>
                      {result.score}/{result.outOf}
                    </span>
                    <Chip color={resultRingColor} bg="rgba(255,255,255,0.04)" border="rgba(255,255,255,0.1)">
                      {resultPct}%
                    </Chip>
                    {result.percentile !== undefined && (
                      <Chip color="#A1A1AA" bg="rgba(255,255,255,0.04)" border="rgba(255,255,255,0.08)">
                        {result.percentile}%ile
                      </Chip>
                    )}
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '7px' }}>
                    {result.physics !== undefined && (
                      <span className="mono" style={{ fontSize: '11px', color: '#A1A1AA', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                        <span style={{ width: '6px', height: '6px', borderRadius: '999px', background: SUBJECT_META.physics.color, display: 'inline-block' }} />
                        P {result.physics}
                      </span>
                    )}
                    {result.chemistry !== undefined && (
                      <span className="mono" style={{ fontSize: '11px', color: '#A1A1AA', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                        <span style={{ width: '6px', height: '6px', borderRadius: '999px', background: SUBJECT_META.chemistry.color, display: 'inline-block' }} />
                        C {result.chemistry}
                      </span>
                    )}
                    {result.maths !== undefined && (
                      <span className="mono" style={{ fontSize: '11px', color: '#A1A1AA', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                        <span style={{ width: '6px', height: '6px', borderRadius: '999px', background: SUBJECT_META.maths.color, display: 'inline-block' }} />
                        M {result.maths}
                      </span>
                    )}
                    {(result.tags ?? []).map((tag) => (
                      <Chip key={tag} color="#A1A1AA" bg="rgba(255,255,255,0.03)" border="rgba(255,255,255,0.08)">
                        {tag}
                      </Chip>
                    ))}
                  </div>
                </div>
              ) : (
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                  <span style={{ fontSize: '12px', color: '#71717A' }}>No score logged</span>
                  <button
                    type="button"
                    className="sleek-btn"
                    style={{ padding: '5px 10px', fontSize: '11.5px' }}
                    onClick={(e) => {
                      stop(e);
                      onOpen();
                    }}
                  >
                    Log score
                  </button>
                </div>
              )
            ) : (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                {insights.remaining === 0 ? (
                  <Chip color="#34D399" bg="rgba(52, 211, 153, 0.12)" border="rgba(52, 211, 153, 0.3)">
                    All chapters done
                  </Chip>
                ) : pacing.isBehind ? (
                  <Chip color="#FB7185" bg="rgba(251, 113, 133, 0.12)" border="rgba(251, 113, 133, 0.3)">
                    Behind pace · {pacing.perDay}/day
                  </Chip>
                ) : (
                  <Chip color="#A1A1AA" bg="rgba(255,255,255,0.04)" border="rgba(255,255,255,0.08)">
                    {insights.remaining} left · {pacing.perDay}/day
                  </Chip>
                )}
                {!cd.isPast && pacing.inPractice > 0 && (
                  <Chip color="#FBBF24" bg="rgba(251, 191, 36, 0.1)" border="rgba(251, 191, 36, 0.26)">
                    {pacing.remainingExclPractice} excl. practice · {pacing.perDayExclPractice}/day
                  </Chip>
                )}
                {insights.dueRevision > 0 && (
                  <Chip color="#FBBF24" bg="rgba(251, 191, 36, 0.12)" border="rgba(251, 191, 36, 0.3)">
                    {insights.dueRevision} due for revision
                  </Chip>
                )}
                {insights.weak > 0 && (
                  <Chip color="#FB7185" bg="rgba(251, 113, 133, 0.12)" border="rgba(251, 113, 133, 0.3)">
                    {insights.weak} weak
                  </Chip>
                )}
                {insights.flagged > 0 && (
                  <Chip color="#FBBF24" bg="rgba(251, 191, 36, 0.12)" border="rgba(251, 191, 36, 0.3)">
                    <Flag size={10} /> {insights.flagged} flagged
                  </Chip>
                )}
              </div>
            )}

            {/* Next-action strip */}
            {!cd.isPast && !isFullSyllabus && insights.next && (
              <div
                className="sleek-card"
                style={{
                  background: 'rgba(255, 255, 255, 0.03)',
                  border: '1px solid var(--hairline)',
                  borderRadius: '8px',
                  padding: '7px 10px',
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  gap: '8px',
                  boxShadow: 'var(--specular)',
                  transition:
                    'background-color 0.24s var(--ease-out-expo), border-color 0.24s var(--ease-out-expo), transform 0.22s var(--ease-out-expo)',
                }}
              >
                <span
                  className="mono"
                  style={{
                    fontSize: '9.5px',
                    fontWeight: 600,
                    letterSpacing: '0.06em',
                    color: SUBJECT_META[insights.next.subject].color,
                    background: 'rgba(255,255,255,0.04)',
                    border: '1px solid var(--hairline)',
                    borderRadius: '5px',
                    padding: '2px 6px',
                    whiteSpace: 'nowrap',
                    boxShadow: 'var(--specular)',
                    transition:
                      'background-color 0.24s var(--ease-out-expo), border-color 0.24s var(--ease-out-expo), transform 0.22s var(--ease-spring)',
                  }}
                >
                  {SUBJECT_LABELS[insights.next.subject]}
                </span>
                <span style={{ fontSize: '12.5px', color: '#E4E4E7', minWidth: 0 }}>
                  Next: {insights.next.chapter.name}
                </span>
                {insights.next.action === 'advance' && insights.next.chapter.confidence === 'weak' && (
                  <Chip color="#FB7185" bg="rgba(251, 113, 133, 0.12)" border="rgba(251, 113, 133, 0.3)">
                    Weak
                  </Chip>
                )}
                {insights.next.action === 'revise' && (
                  <Chip color="#FBBF24" bg="rgba(251, 191, 36, 0.12)" border="rgba(251, 191, 36, 0.3)">
                    Due review
                  </Chip>
                )}
                <button
                  type="button"
                  className="sleek-btn"
                  style={{ padding: '5px 10px', fontSize: '11.5px', marginLeft: 'auto' }}
                  onClick={(e) => {
                    stop(e);
                    onSetStage(insights.next!.subject, insights.next!.chapter.id, insights.next!.targetStage);
                  }}
                >
                  {insights.next.action === 'revise'
                    ? '↻ Mark revised'
                    : `Mark ${STAGE_META[insights.next.targetStage].short.toLowerCase()}`}
                </button>
              </div>
            )}

            {/* Syllabus toggle */}
            {!isFullSyllabus && (
              <button
                type="button"
                className="sleek-btn"
                style={{ padding: '5px 10px', fontSize: '11.5px', alignSelf: 'flex-start' }}
                aria-expanded={showSyllabus}
                onClick={(e) => {
                  stop(e);
                  setShowSyllabus((v) => !v);
                }}
              >
                {showSyllabus ? 'Hide syllabus' : `Syllabus · ${insights.total}`}
                <ChevronDown
                  size={12}
                  style={{
                    transform: showSyllabus ? 'rotate(180deg)' : 'rotate(0deg)',
                    transition: 'transform 0.22s var(--ease-spring)',
                  }}
                />
              </button>
            )}

            {/* Expanded syllabus */}
            {showSyllabus && !isFullSyllabus && (
              <div
                className="sleek-card"
                style={{
                  background: 'rgba(255, 255, 255, 0.02)',
                  border: '1px solid var(--hairline)',
                  borderRadius: '8px',
                  padding: '12px',
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
                  gap: '16px',
                  boxShadow: 'var(--specular)',
                  transition:
                    'background-color 0.24s var(--ease-out-expo), border-color 0.24s var(--ease-out-expo), transform 0.22s var(--ease-out-expo)',
                }}
                onClick={stop}
              >
                {subjectProgress.map((row) => {
                  const subjectMeta = SUBJECT_META[row.subject];
                  const list = exam.portions[row.subject] ?? [];
                  return (
                    <div key={row.subject} style={{ minWidth: 0 }}>
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
                          paddingBottom: '6px',
                          marginBottom: '6px',
                        }}
                      >
                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '6px',
                            fontSize: '11.5px',
                            fontWeight: 600,
                            color: '#F4F4F5',
                          }}
                        >
                          <span
                            style={{
                              width: '7px',
                              height: '7px',
                              borderRadius: '999px',
                              background: subjectMeta.color,
                              display: 'inline-block',
                            }}
                          />
                          {SUBJECT_LABELS[row.subject].toLowerCase()}
                        </span>
                        <span className="mono" style={{ fontSize: '11px', color: '#71717A' }}>
                          {row.done}/{row.total}
                        </span>
                      </div>
                      {list.map((chap) => renderChapterRow(row.subject, chap.id))}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Right Status Column (Desktop only — mobile uses unified top row) */}
      {!isMobile && (
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'flex-end',
            justifyContent: 'space-between',
            gap: '8px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            {countdownPill}
            <ArrowUpRight size={14} className="row-arrow" color="#A1A1AA" />
          </div>
          {hasChapters && !isDeadline && (
            cd.isPast && result ? (
              <ReadinessRing
                pct={resultPct}
                label={`${result.score}/${result.outOf}`}
                color={resultRingColor}
              />
            ) : (
              <ReadinessRing pct={insights.pct} label={`${insights.done}/${insights.total}`} color={meta.color} />
            )
          )}
        </div>
      )}
    </div>
  );
};
