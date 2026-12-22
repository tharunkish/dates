import React, { useMemo, useState } from 'react';
import { X, TrendingUp } from 'lucide-react';
import type { ExamEntry } from '../types';
import { formatReadableDate, getExamMeta } from '../utils/examUtils';

interface ScoreTrendModalProps {
  exams: ExamEntry[];
  onSelectExam: (id: string) => void;
  onClose: () => void;
}

type SeriesKey = 'Mock' | 'KCET' | 'Preboard' | 'JEE';

const SERIES_COLORS: Record<SeriesKey, string> = {
  Mock: '#38BDF8',
  KCET: '#34D399',
  Preboard: '#A78BFA',
  JEE: '#FB923C',
};

function getSeriesKey(exam: ExamEntry): SeriesKey {
  const label = getExamMeta(exam).label;
  if (label === 'KCET') return 'KCET';
  if (label === 'Preboard' || label === 'Board') return 'Preboard';
  if (label === 'JEE') return 'JEE';
  return 'Mock';
}

export const ScoreTrendModal: React.FC<ScoreTrendModalProps> = ({
  exams,
  onSelectExam,
  onClose,
}) => {
  const [activeSeries, setActiveSeries] = useState<Record<SeriesKey, boolean>>({
    Mock: true,
    KCET: true,
    Preboard: true,
    JEE: true,
  });
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const scoredExams = useMemo(() => {
    return exams
      .filter((e) => e.result && e.result.outOf > 0)
      .sort((a, b) => a.date.localeCompare(b.date));
  }, [exams]);

  const visibleExams = useMemo(() => {
    return scoredExams.filter((e) => activeSeries[getSeriesKey(e)]);
  }, [scoredExams, activeSeries]);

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

  const W = 640;
  const H = 200;
  const PAD = 24;

  const xFor = (idx: number, total: number) =>
    total <= 1 ? W / 2 : PAD + (idx / (total - 1)) * (W - PAD * 2);
  const yFor = (pct: number) => H - PAD - (Math.max(0, Math.min(100, pct)) / 100) * (H - PAD * 2);

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 75,
        background: 'rgba(0, 0, 0, 0.78)',
        backdropFilter: 'blur(10px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '20px',
      }}
      onClick={onClose}
    >
      <div
        className="sleek-card view-fade"
        style={{
          width: '100%',
          maxWidth: '720px',
          maxHeight: '90vh',
          overflowY: 'auto',
          background: 'rgba(12, 13, 16, 0.94)',
          border: '1px solid rgba(255, 255, 255, 0.12)',
          boxShadow: '0 24px 64px rgba(0, 0, 0, 0.65)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '16px 22px',
            borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
          }}
        >
          <span className="serif" style={{ fontSize: '24px', color: '#F4F4F5', display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
            <TrendingUp size={16} color="#38BDF8" /> Score Analytics
          </span>
          <button className="sleek-btn" style={{ padding: '6px 8px' }} onClick={onClose} aria-label="Close scores">
            <X size={15} />
          </button>
        </div>

        <div style={{ padding: '22px', display: 'grid', gap: '20px' }}>
          {/* Series Toggles */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
            {(['Mock', 'KCET', 'Preboard', 'JEE'] as SeriesKey[]).map((key) => {
              const active = activeSeries[key];
              const color = SERIES_COLORS[key];
              return (
                <button
                  key={key}
                  onClick={() => setActiveSeries((prev) => ({ ...prev, [key]: !prev[key] }))}
                  style={{
                    padding: '4px 10px',
                    borderRadius: '999px',
                    fontSize: '11.5px',
                    fontWeight: 600,
                    cursor: 'pointer',
                    border: `1px solid ${active ? color : 'rgba(255,255,255,0.08)'}`,
                    background: active ? 'rgba(255,255,255,0.05)' : 'transparent',
                    color: active ? color : '#71717A',
                  }}
                >
                  ● {key}
                </button>
              );
            })}
          </div>

          {scoredExams.length === 0 ? (
            <div style={{ padding: '36px 20px', textAlign: 'center', color: '#71717A', fontSize: '13.5px' }}>
              No scores logged yet. Open any exam and log your score to see your trend.
            </div>
          ) : (
            <>
              {/* Normalized % SVG Chart */}
              <div style={{ background: 'rgba(255,255,255,0.02)', borderRadius: '10px', padding: '12px' }}>
                <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', height: 'auto', display: 'block' }}>
                  {[25, 50, 75, 100].map((pct) => (
                    <g key={pct}>
                      <line
                        x1={PAD}
                        x2={W - PAD}
                        y1={yFor(pct)}
                        y2={yFor(pct)}
                        stroke="rgba(255,255,255,0.06)"
                        strokeDasharray="3 3"
                      />
                      <text x={4} y={yFor(pct) + 3} fill="#52525B" fontSize="9" fontFamily="var(--font-mono)">
                        {pct}%
                      </text>
                    </g>
                  ))}

                  {(['Mock', 'KCET', 'Preboard', 'JEE'] as SeriesKey[]).map((key) => {
                    if (!activeSeries[key]) return null;
                    const pts = visibleExams
                      .map((ex, i) => ({ ex, i }))
                      .filter(({ ex }) => getSeriesKey(ex) === key);
                    if (pts.length < 2) return null;
                    const d = pts
                      .map(({ ex, i }, idx) => {
                        const pct = (ex.result!.score / ex.result!.outOf) * 100;
                        return `${idx === 0 ? 'M' : 'L'} ${xFor(i, visibleExams.length)} ${yFor(pct)}`;
                      })
                      .join(' ');
                    return <path key={key} d={d} fill="none" stroke={SERIES_COLORS[key]} strokeWidth="2" />;
                  })}

                  {visibleExams.map((ex, i) => {
                    const pct = (ex.result!.score / ex.result!.outOf) * 100;
                    const color = SERIES_COLORS[getSeriesKey(ex)];
                    const isHovered = hoveredExam?.id === ex.id;
                    return (
                      <circle
                        key={ex.id}
                        cx={xFor(i, visibleExams.length)}
                        cy={yFor(pct)}
                        r={isHovered ? 5.5 : 4}
                        fill={color}
                        stroke="#0c0d10"
                        strokeWidth="1.5"
                        style={{ cursor: 'pointer' }}
                        onMouseEnter={() => setHoveredId(ex.id)}
                        onClick={() => {
                          onClose();
                          onSelectExam(ex.id);
                        }}
                      />
                    );
                  })}
                </svg>

                {hoveredExam && hoveredExam.result && (
                  <div
                    style={{
                      marginTop: '10px',
                      paddingTop: '10px',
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
                    <div className="mono" style={{ color: SERIES_COLORS[getSeriesKey(hoveredExam)], fontWeight: 600 }}>
                      {hoveredExam.result.score}/{hoveredExam.result.outOf} (
                      {Math.round((hoveredExam.result.score / hoveredExam.result.outOf) * 100)}%)
                    </div>
                  </div>
                )}
              </div>

              {/* Subject Weakness Radar */}
              {subjectRadar.items.some((i) => i.pct !== null) && (
                <div>
                  <div style={{ fontSize: '12px', fontWeight: 600, color: '#A1A1AA', marginBottom: '10px' }}>
                    Subject Averages
                    {subjectRadar.weakest && (
                      <span style={{ color: '#F87171', marginLeft: '8px', fontWeight: 500 }}>
                        · Focus on {subjectRadar.weakest}
                      </span>
                    )}
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '10px' }}>
                    {subjectRadar.items.map((item) => (
                      <div key={item.label} style={{ padding: '10px 12px', borderRadius: '8px', background: 'rgba(255,255,255,0.03)' }}>
                        <div style={{ fontSize: '11.5px', color: '#A1A1AA', marginBottom: '4px' }}>{item.label}</div>
                        <div className="mono" style={{ fontSize: '18px', fontWeight: 600, color: item.pct !== null ? item.color : '#52525B' }}>
                          {item.pct !== null ? `${item.pct}%` : '—'}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
