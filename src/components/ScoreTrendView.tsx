import React, { useMemo, useState } from 'react';
import type { ExamEntry } from '../types';
import { formatReadableDate, getExamMeta } from '../utils/examUtils';

interface ScoreTrendViewProps {
  exams: ExamEntry[];
  onSelectExam: (id: string) => void;
}

type Mode = 'competitive' | 'boards';
type CompSeries = 'Mock' | 'Adv' | 'KCET' | 'JEE';

const COMP_COLORS: Record<CompSeries, string> = {
  Mock: '#60A5FA',
  Adv: '#EAB308',
  KCET: '#2DD4BF',
  JEE: '#F59E0B',
};

function getCompSeries(exam: ExamEntry): CompSeries {
  if (/advanced/i.test(exam.title) && exam.category === 'MOCK') return 'Adv';
  const label = getExamMeta(exam).label;
  if (label === 'KCET') return 'KCET';
  if (label === 'JEE') return 'JEE';
  return 'Mock';
}

export const ScoreTrendView: React.FC<ScoreTrendViewProps> = ({ exams, onSelectExam }) => {
  const [mode, setMode] = useState<Mode>('competitive');
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const scoredExams = useMemo(() => {
    return exams
      .filter((e) => e.result && e.result.outOf > 0)
      .sort((a, b) => a.date.localeCompare(b.date));
  }, [exams]);

  const visibleExams = useMemo(() => {
    if (mode === 'boards') {
      return scoredExams.filter((e) => e.category === 'PREBOARD' || e.category === 'BOARD');
    }
    return scoredExams.filter(
      (e) =>
        e.category !== 'PREBOARD' &&
        e.category !== 'BOARD' &&
        e.result?.percentile !== undefined
    );
  }, [scoredExams, mode]);

  const subjectRadar = useMemo(() => {
    let pSum = 0, pCount = 0;
    let cSum = 0, cCount = 0;
    let mSum = 0, mCount = 0;
    for (const ex of scoredExams) {
      const r = ex.result!;
      const perSubjMax = r.outOf / 3;
      if (r.physics !== undefined && perSubjMax > 0) {
        pSum += (r.physics / perSubjMax) * 100;
        pCount++;
      }
      if (r.chemistry !== undefined && perSubjMax > 0) {
        cSum += (r.chemistry / perSubjMax) * 100;
        cCount++;
      }
      if (r.maths !== undefined && perSubjMax > 0) {
        mSum += (r.maths / perSubjMax) * 100;
        mCount++;
      }
    }
    const items = [
      { label: 'Physics', pct: pCount ? Math.round(pSum / pCount) : null, color: '#38BDF8' },
      { label: 'Chemistry', pct: cCount ? Math.round(cSum / cCount) : null, color: '#34D399' },
      { label: 'Maths', pct: mCount ? Math.round(mSum / mCount) : null, color: '#FB923C' },
    ];
    const valid = items.filter((i) => i.pct !== null) as Array<{ label: string; pct: number; color: string }>;
    const weakest = valid.length > 1 ? valid.reduce((a, b) => (a.pct < b.pct ? a : b)).label : null;
    return { items, weakest };
  }, [scoredExams]);

  const hoveredExam = visibleExams.find((e) => e.id === hoveredId) ?? visibleExams[visibleExams.length - 1] ?? null;

  const W = 680;
  const H = 220;
  const PAD = 28;
  const xFor = (idx: number, total: number) =>
    total <= 1 ? W / 2 : PAD + (idx / (total - 1)) * (W - PAD * 2);
  const yFor = (val: number) => H - PAD - (Math.max(0, Math.min(100, val)) / 100) * (H - PAD * 2);

  return (
    <div className="view-fade" style={{ display: 'grid', gap: '20px' }}>
      {/* Mode Switcher: Competitive (%ile) vs Boards (%) */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
        <div
          style={{
            display: 'inline-flex',
            padding: '2px',
            borderRadius: '8px',
            background: 'rgba(18, 20, 24, 0.55)',
            border: '1px solid var(--hairline)',
            boxShadow: 'var(--specular), var(--shadow-card)',
          }}
        >
          {(
            [
              { id: 'competitive', label: 'Competitive (%ile)' },
              { id: 'boards', label: 'Boards (%)' },
            ] as const
          ).map((m) => (
            <button
              key={m.id}
              onClick={() => setMode(m.id)}
              style={{
                padding: '5px 12px',
                fontSize: '12px',
                fontWeight: mode === m.id ? 600 : 400,
                borderRadius: '6px',
                border: '1px solid transparent',
                background: mode === m.id ? 'rgba(255,255,255,0.12)' : 'transparent',
                color: mode === m.id ? '#F4F4F5' : '#A1A1AA',
                cursor: 'pointer',
                boxShadow: mode === m.id ? 'var(--specular), var(--shadow-card)' : undefined,
                transform: mode === m.id ? 'translateY(-0.5px)' : 'translateY(0)',
                transition:
                  'transform 0.32s var(--ease-spring), background-color 0.28s var(--ease-out-expo), border-color 0.28s var(--ease-out-expo), color 0.22s ease, box-shadow 0.28s var(--ease-out-expo)',
              }}
            >
              {m.label}
            </button>
          ))}
        </div>

        {mode === 'competitive' && (
          <div style={{ display: 'flex', gap: '12px', fontSize: '11.5px' }}>
            {(['Mock', 'Adv', 'KCET', 'JEE'] as CompSeries[]).map((k) => (
              <span key={k} style={{ color: COMP_COLORS[k] }}>
                ● {k}
              </span>
            ))}
          </div>
        )}
      </div>

      {visibleExams.length === 0 ? (
        <div
          className="sleek-card stagger-item"
          style={
            {
              padding: '44px 20px',
              textAlign: 'center',
              color: '#71717A',
              fontSize: '13.5px',
              animationFillMode: 'backwards',
              ['--i' as string]: 0,
            } as React.CSSProperties
          }
        >
          {mode === 'competitive'
            ? 'No competitive percentiles logged yet. Open any Mock, KCET, or JEE exam to log your %ile.'
            : 'No Preboard or Board scores logged yet.'}
        </div>
      ) : (
        <div
          className="sleek-card stagger-item"
          onMouseEnter={(e) => {
            e.currentTarget.style.boxShadow = 'var(--specular), var(--shadow-card-hover)';
            e.currentTarget.style.borderColor = 'var(--hairline-strong)';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.boxShadow = 'var(--specular), var(--shadow-card)';
            e.currentTarget.style.borderColor = 'var(--hairline)';
          }}
          style={
            {
              padding: '16px',
              animationFillMode: 'backwards',
              ['--i' as string]: 0,
              transition:
                'transform 0.32s var(--ease-spring), border-color 0.28s var(--ease-out-expo), background-color 0.28s var(--ease-out-expo), box-shadow 0.28s var(--ease-out-expo)',
            } as React.CSSProperties
          }
        >
          <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', height: 'auto', display: 'block' }}>
            {[25, 50, 75, 100].map((v) => (
              <g key={v}>
                <line
                  x1={PAD}
                  x2={W - PAD}
                  y1={yFor(v)}
                  y2={yFor(v)}
                  stroke="rgba(255,255,255,0.06)"
                  strokeDasharray="3 3"
                />
                <text x={4} y={yFor(v) + 3} fill="#52525B" fontSize="9" fontFamily="var(--font-mono)">
                  {v}
                  {mode === 'competitive' ? '' : '%'}
                </text>
              </g>
            ))}

            {mode === 'competitive' ? (
              (['Mock', 'Adv', 'KCET', 'JEE'] as CompSeries[]).map((key) => {
                const pts = visibleExams
                  .map((ex, i) => ({ ex, i }))
                  .filter(({ ex }) => getCompSeries(ex) === key);
                if (pts.length < 2) return null;
                const d = pts
                  .map(({ ex, i }, idx) => `${idx === 0 ? 'M' : 'L'} ${xFor(i, visibleExams.length)} ${yFor(ex.result!.percentile!)}`)
                  .join(' ');
                return <path key={key} d={d} fill="none" stroke={COMP_COLORS[key]} strokeWidth="2" />;
              })
            ) : (
              visibleExams.length >= 2 && (
                <path
                  d={visibleExams
                    .map((ex, i) => {
                      const pct = (ex.result!.score / ex.result!.outOf) * 100;
                      return `${i === 0 ? 'M' : 'L'} ${xFor(i, visibleExams.length)} ${yFor(pct)}`;
                    })
                    .join(' ')}
                  fill="none"
                  stroke="#A78BFA"
                  strokeWidth="2"
                />
              )
            )}

            {visibleExams.map((ex, i) => {
              const val =
                mode === 'competitive'
                  ? ex.result!.percentile!
                  : (ex.result!.score / ex.result!.outOf) * 100;
              const color = mode === 'competitive' ? COMP_COLORS[getCompSeries(ex)] : '#A78BFA';
              const isHovered = hoveredExam?.id === ex.id;
              return (
                <circle
                  key={ex.id}
                  cx={xFor(i, visibleExams.length)}
                  cy={yFor(val)}
                  r={isHovered ? 5.5 : 4}
                  fill={color}
                  stroke="#0c0d10"
                  strokeWidth="1.5"
                  style={{ cursor: 'pointer' }}
                  onMouseEnter={() => setHoveredId(ex.id)}
                  onClick={() => onSelectExam(ex.id)}
                />
              );
            })}
          </svg>

          {hoveredExam && hoveredExam.result && (
            <div
              style={{
                marginTop: '12px',
                paddingTop: '12px',
                borderTop: '1px solid rgba(255,255,255,0.06)',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '8px',
                fontSize: '12.5px',
              }}
            >
              <div>
                <span style={{ fontWeight: 600, color: '#F4F4F5' }}>{hoveredExam.title}</span>
                <span style={{ color: '#71717A', marginLeft: '8px' }}>{formatReadableDate(hoveredExam.date)}</span>
              </div>
              <div className="mono" style={{ color: mode === 'competitive' ? COMP_COLORS[getCompSeries(hoveredExam)] : '#A78BFA', fontWeight: 600 }}>
                {mode === 'competitive'
                  ? `${hoveredExam.result.percentile}%ile · ${hoveredExam.result.score}/${hoveredExam.result.outOf}`
                  : `${hoveredExam.result.score}/${hoveredExam.result.outOf} (${Math.round(
                      (hoveredExam.result.score / hoveredExam.result.outOf) * 100
                    )}%)`}
              </div>
            </div>
          )}
        </div>
      )}

      {subjectRadar.items.some((i) => i.pct !== null) && (
        <div
          className="sleek-card stagger-item"
          style={
            {
              padding: '16px',
              animationFillMode: 'backwards',
              ['--i' as string]: 1,
            } as React.CSSProperties
          }
        >
          <div style={{ fontSize: '12px', fontWeight: 600, color: '#A1A1AA', marginBottom: '10px' }}>
            Subject Averages
            {subjectRadar.weakest && (
              <span style={{ color: '#F87171', marginLeft: '8px', fontWeight: 500 }}>
                · Focus on {subjectRadar.weakest}
              </span>
            )}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '10px' }}>
            {subjectRadar.items.map((item, idx) => (
              <div
                key={item.label}
                className="stagger-item"
                style={
                  {
                    padding: '10px 12px',
                    borderRadius: '8px',
                    background: 'rgba(255,255,255,0.03)',
                    border: '1px solid var(--hairline)',
                    boxShadow: 'var(--specular), var(--shadow-card)',
                    animationFillMode: 'backwards',
                    ['--i' as string]: idx + 1,
                    transition:
                      'transform 0.32s var(--ease-spring), border-color 0.28s var(--ease-out-expo), background-color 0.28s var(--ease-out-expo), box-shadow 0.28s var(--ease-out-expo)',
                  } as React.CSSProperties
                }
              >
                <div style={{ fontSize: '11.5px', color: '#A1A1AA', marginBottom: '4px' }}>{item.label}</div>
                <div className="mono" style={{ fontSize: '18px', fontWeight: 600, color: item.pct !== null ? item.color : '#52525B' }}>
                  {item.pct !== null ? `${item.pct}%` : '—'}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
