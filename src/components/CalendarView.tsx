import React, { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import type { ExamEntry } from '../types';
import { getExamMeta, getPortionStats } from '../utils/examUtils';

interface CalendarViewProps {
  exams: ExamEntry[];
  now: Date;
  onSelectExam: (id: string) => void;
  onAddOnDate: (dateStr: string) => void;
}

const WEEKDAYS = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];

export const CalendarView: React.FC<CalendarViewProps> = ({
  exams,
  now,
  onSelectExam,
  onAddOnDate,
}) => {
  const [cursor, setCursor] = useState(() => new Date(now.getFullYear(), now.getMonth(), 1));
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth <= 640 : false
  );
  const [selectedDayStr, setSelectedDayStr] = useState<string>(() => {
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  });

  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth <= 640);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const year = cursor.getFullYear();
  const month = cursor.getMonth();

  const examsByDate = useMemo(() => {
    const map = new Map<string, ExamEntry[]>();
    for (const ex of exams) {
      const list = map.get(ex.date) ?? [];
      list.push(ex);
      map.set(ex.date, list);
    }
    return map;
  }, [exams]);

  const cells = useMemo(() => {
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const list: Array<{ day: number | null; dateStr?: string }> = [];

    for (let i = 0; i < firstDay; i++) list.push({ day: null });
    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      list.push({ day: d, dateStr });
    }
    return list;
  }, [year, month]);

  const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate()
  ).padStart(2, '0')}`;

  return (
    <div className="calendar-wrap view-fade">
      {/* Month Header */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: '14px',
        }}
      >
        <span className="mono" style={{ fontSize: '13px', fontWeight: 600, letterSpacing: '0.06em', color: '#ECEAE4' }}>
          {cursor.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' }).toUpperCase()}
        </span>
        <div style={{ display: 'flex', gap: '6px' }}>
          <button
            className="sleek-btn"
            style={{ padding: '5px 9px' }}
            onClick={() => setCursor(new Date(year, month - 1, 1))}
            title="Previous month"
          >
            <ChevronLeft size={14} />
          </button>
          <button
            className="sleek-btn"
            style={{ padding: '5px 10px', fontSize: '11.5px' }}
            onClick={() => setCursor(new Date(now.getFullYear(), now.getMonth(), 1))}
          >
            Today
          </button>
          <button
            className="sleek-btn"
            style={{ padding: '5px 9px' }}
            onClick={() => setCursor(new Date(year, month + 1, 1))}
            title="Next month"
          >
            <ChevronRight size={14} />
          </button>
        </div>
      </div>

      {/* Weekday Labels */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(7, 1fr)',
          borderBottom: '1px solid var(--hairline)',
          paddingBottom: '8px',
          marginBottom: '4px',
        }}
      >
        {WEEKDAYS.map((w) => (
          <div
            key={w}
            className="mono"
            style={{ fontSize: '10.5px', color: '#71717A', textAlign: 'center', letterSpacing: '0.06em' }}
          >
            {w}
          </div>
        ))}
      </div>

      {/* 7-Column Grid */}
      <div
        style={{
          flex: 1,
          minHeight: 0,
          display: 'grid',
          gridTemplateColumns: 'repeat(7, 1fr)',
          gridAutoRows: '1fr',
          gap: '4px',
        }}
      >
        {cells.map((cell, idx) => {
          if (!cell.day || !cell.dateStr) {
            return <div key={`empty-${idx}`} style={{ minHeight: 0 }} />;
          }

          const dayExams = examsByDate.get(cell.dateStr) ?? [];
          const isToday = cell.dateStr === todayStr;
          const isPastDay = cell.dateStr < todayStr;
          const isSelectedDay = isMobile && cell.dateStr === selectedDayStr;

          if (isMobile) {
            return (
              <button
                key={cell.dateStr}
                type="button"
                onClick={() => setSelectedDayStr(cell.dateStr!)}
                style={{
                  minHeight: '48px',
                  padding: '6px 4px',
                  borderRadius: '8px',
                  background: isSelectedDay
                    ? 'rgba(255, 255, 255, 0.1)'
                    : isToday
                    ? 'rgba(255, 255, 255, 0.05)'
                    : 'rgba(255, 255, 255, 0.02)',
                  border: isSelectedDay
                    ? '1px solid var(--hairline-strong)'
                    : isToday
                    ? '1px solid var(--hairline)'
                    : '1px solid var(--hairline)',
                  borderTop: isToday ? '2px solid #F4F4F5' : undefined,
                  boxShadow: isSelectedDay ? 'var(--specular), var(--shadow-card)' : isToday ? 'var(--specular)' : undefined,
                  transform: isSelectedDay ? 'translateY(-1px) scale(1.02)' : 'translateY(0) scale(1)',
                  opacity: isPastDay && !isSelectedDay ? 0.45 : 1,
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '5px',
                  cursor: 'pointer',
                  transition:
                    'transform 0.32s var(--ease-spring), border-color 0.28s var(--ease-out-expo), background-color 0.28s var(--ease-out-expo), box-shadow 0.28s var(--ease-out-expo), opacity 0.28s var(--ease-out-expo)',
                }}
              >
                <span
                  className="mono"
                  style={{
                    fontSize: '11.5px',
                    fontWeight: isToday || isSelectedDay ? 700 : 500,
                    padding: isToday ? '1px 5px' : '0',
                    borderRadius: '999px',
                    background: isToday ? '#F4F4F5' : 'transparent',
                    color: isToday ? '#050506' : '#E4E4E7',
                  }}
                >
                  {String(cell.day).padStart(2, '0')}
                </span>
                <div style={{ display: 'flex', gap: '3px', flexWrap: 'wrap', justifyContent: 'center' }}>
                  {dayExams.slice(0, 4).map((ex) => (
                    <span
                      key={ex.id}
                      style={{
                        width: '5px',
                        height: '5px',
                        borderRadius: '999px',
                        background: getExamMeta(ex).color,
                      }}
                    />
                  ))}
                </div>
              </button>
            );
          }

          return (
            <div
              key={cell.dateStr}
              style={{
                minHeight: 0,
                overflow: 'hidden',
                padding: '6px',
                borderRadius: '8px',
                background: isToday ? 'rgba(255, 255, 255, 0.05)' : 'rgba(255, 255, 255, 0.02)',
                border: '1px solid var(--hairline)',
                borderTop: isToday ? '2px solid #F4F4F5' : '1px solid var(--hairline)',
                boxShadow: isToday ? 'var(--specular), var(--shadow-card)' : 'var(--specular)',
                opacity: isPastDay ? 0.45 : 1,
                display: 'flex',
                flexDirection: 'column',
                gap: '5px',
                transition:
                  'transform 0.32s var(--ease-spring), border-color 0.28s var(--ease-out-expo), background-color 0.28s var(--ease-out-expo), box-shadow 0.28s var(--ease-out-expo), opacity 0.28s var(--ease-out-expo)',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span
                  className="mono"
                  style={{
                    fontSize: '11px',
                    fontWeight: isToday ? 700 : 500,
                    padding: isToday ? '1px 6px' : '0',
                    borderRadius: '999px',
                    background: isToday ? '#F4F4F5' : 'transparent',
                    color: isToday ? '#050506' : '#A1A1AA',
                  }}
                >
                  {String(cell.day).padStart(2, '0')}
                </span>
                <button
                  onClick={() => onAddOnDate(cell.dateStr!)}
                  title={`Add exam on ${cell.dateStr}`}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: '#71717A',
                    cursor: 'pointer',
                    padding: '1px',
                    display: 'inline-flex',
                  }}
                >
                  <Plus size={12} />
                </button>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', overflow: 'hidden' }}>
                {dayExams.map((ex) => {
                  const meta = getExamMeta(ex);
                  const stats = getPortionStats(ex);
                  return (
                    <button
                      key={ex.id}
                      onClick={() => onSelectExam(ex.id)}
                      style={{
                        position: 'relative',
                        width: '100%',
                        textAlign: 'left',
                        padding: '5px 7px 6px',
                        borderRadius: '6px',
                        border: `1px solid ${meta.border}`,
                        background: `linear-gradient(135deg, ${meta.bg}, rgba(255,255,255,0.02))`,
                        color: '#F4F4F5',
                        fontSize: '10.5px',
                        fontWeight: 500,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '5px',
                        cursor: 'pointer',
                        overflow: 'hidden',
                        boxShadow: 'var(--specular)',
                        transition:
                          'transform 0.32s var(--ease-spring), border-color 0.28s var(--ease-out-expo), background-color 0.28s var(--ease-out-expo), box-shadow 0.28s var(--ease-out-expo)',
                      }}
                      title={`${ex.title}${ex.time ? ` (${ex.time})` : ''}`}
                    >
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '5px',
                          minWidth: 0,
                          flex: 1,
                        }}
                      >
                        <span
                          style={{
                            width: '5px',
                            height: '5px',
                            borderRadius: '999px',
                            background: meta.color,
                            flexShrink: 0,
                          }}
                        />
                        <span
                          style={{
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                          }}
                        >
                          {ex.title}
                        </span>
                      </span>
                      {stats.total > 0 && (
                        <span
                          style={{
                            position: 'absolute',
                            left: 0,
                            right: 0,
                            bottom: 0,
                            height: '2px',
                            background: 'rgba(255,255,255,0.06)',
                          }}
                        >
                          <span
                            style={{
                              display: 'block',
                              height: '100%',
                              width: `${stats.pct}%`,
                              background: meta.color,
                            }}
                          />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {/* Mobile Selected Day Agenda */}
      {isMobile && (
        <div
          className="sleek-card"
          style={{
            marginTop: '14px',
            padding: '14px',
            display: 'flex',
            flexDirection: 'column',
            gap: '10px',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span className="mono" style={{ fontSize: '11.5px', color: '#A1A1AA', fontWeight: 600 }}>
              {selectedDayStr}
            </span>
            <button
              className="sleek-btn"
              style={{ padding: '4px 9px', fontSize: '11.5px' }}
              onClick={() => onAddOnDate(selectedDayStr)}
            >
              <Plus size={12} /> Add
            </button>
          </div>
          {(examsByDate.get(selectedDayStr) ?? []).length === 0 ? (
            <div style={{ fontSize: '12.5px', color: '#71717A' }}>No exams scheduled on this day.</div>
          ) : (
            (examsByDate.get(selectedDayStr) ?? []).map((ex, idx) => {
              const meta = getExamMeta(ex);
              return (
                <button
                  key={ex.id}
                  className="stagger-item"
                  onClick={() => onSelectExam(ex.id)}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.transform = 'translateY(-1px)';
                    e.currentTarget.style.boxShadow = 'var(--specular), var(--shadow-card)';
                    e.currentTarget.style.borderColor = 'var(--hairline-strong)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.transform = 'translateY(0)';
                    e.currentTarget.style.boxShadow = 'var(--specular)';
                    e.currentTarget.style.borderColor = meta.border;
                  }}
                  style={
                    {
                      width: '100%',
                      textAlign: 'left',
                      padding: '10px 12px',
                      borderRadius: '8px',
                      border: `1px solid ${meta.border}`,
                      background: meta.bg,
                      color: '#F4F4F5',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: '10px',
                      cursor: 'pointer',
                      boxShadow: 'var(--specular)',
                      animationFillMode: 'backwards',
                      ['--i' as string]: idx,
                      transition:
                        'transform 0.32s var(--ease-spring), border-color 0.28s var(--ease-out-expo), background-color 0.28s var(--ease-out-expo), box-shadow 0.28s var(--ease-out-expo)',
                    } as React.CSSProperties
                  }
                >
                  <span style={{ fontSize: '13.5px', fontWeight: 600 }}>{ex.title}</span>
                  {ex.time && (
                    <span className="mono" style={{ fontSize: '11.5px', color: meta.color, flexShrink: 0 }}>
                      {ex.time}
                    </span>
                  )}
                </button>
              );
            })
          )}
        </div>
      )}
    </div>
  );
};
