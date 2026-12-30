import React from 'react';
import { X, CheckCircle2, Sparkles } from 'lucide-react';
import type { ExamEntry, StudySession, TodoItem } from '../types';
import { SUBJECT_ORDER, getChapterStage, getExamMeta, getPacing } from '../utils/examUtils';
import { getChapterKey } from '../utils/planUtils';
import { formatDuration, getSessionStats } from '../utils/sessionUtils';

interface EveningReviewModalProps {
  exams: ExamEntry[];
  todos: TodoItem[];
  now: Date;
  sessions?: StudySession[];
  onClearDoneTodos: () => void;
  onSelectExam: (id: string) => void;
  onClose: () => void;
}

export const EveningReviewModal: React.FC<EveningReviewModalProps> = ({
  exams,
  todos,
  now,
  sessions,
  onClearDoneTodos,
  onSelectExam,
  onClose,
}) => {
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const revisedToday: Array<{ examTitle: string; chapterName: string }> = [];
  const seenKeys = new Set<string>();

  for (const ex of exams) {
    for (const subject of SUBJECT_ORDER) {
      for (const ch of ex.portions[subject] ?? []) {
        if (getChapterStage(ch) === 'revised' && ch.doneAt && ch.doneAt >= todayStart) {
          const key = getChapterKey(subject, ch.name);
          if (seenKeys.has(key)) continue;
          seenKeys.add(key);
          revisedToday.push({ examTitle: ex.title, chapterName: ch.name });
        }
      }
    }
  }

  const sessionStats = sessions ? getSessionStats(sessions, now) : null;

  const doneTodos = todos.filter((t) => t.done);
  const urgentExams = exams
    .map((ex) => ({ ex, pacing: getPacing(ex, now) }))
    .filter((x) => x.pacing.remaining > 0)
    .slice(0, 3);

  return (
    <div
      className="modal-backdrop modal-backdrop-in"
      style={{ zIndex: 75 }}
      onClick={onClose}
    >
      <div
        className="sleek-card modal-sheet modal-sheet-in"
        style={{
          maxWidth: '520px',
          background: 'rgba(12, 13, 16, 0.94)',
          border: '1px solid var(--hairline-strong)',
          boxShadow: 'var(--specular), var(--shadow-modal)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '16px 22px',
            borderBottom: '1px solid var(--hairline)',
          }}
        >
          <span className="serif" style={{ fontSize: '24px', color: '#F4F4F5', display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
            <Sparkles size={16} color="#FB923C" /> Evening Review
          </span>
          <button className="sleek-btn" style={{ padding: '6px 8px' }} onClick={onClose} aria-label="Close review">
            <X size={15} />
          </button>
        </div>

        <div style={{ padding: '22px', display: 'grid', gap: '20px' }}>
          {sessionStats && sessionStats.todaySessions > 0 && (
            <div
              className="mono"
              style={{
                fontSize: '12px',
                color: '#A1A1AA',
                padding: '10px 12px',
                borderRadius: '8px',
                background: 'rgba(255,255,255,0.03)',
                border: '1px solid var(--hairline)',
                boxShadow: 'var(--specular)',
              }}
            >
              Today: {sessionStats.todaySessions} {sessionStats.todaySessions === 1 ? 'session' : 'sessions'} ·{' '}
              {formatDuration(sessionStats.todaySeconds)} · {sessionStats.todayQuestions} Qs
            </div>
          )}

          {/* Today's Wins */}
          <section>
            <div style={{ fontSize: '12px', fontWeight: 600, color: '#A1A1AA', marginBottom: '10px' }}>
              Revised today ({revisedToday.length})
            </div>
            {revisedToday.length === 0 ? (
              <div style={{ fontSize: '13px', color: '#71717A' }}>
                No chapters marked revised today yet.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                {revisedToday.map((item, i) => (
                  <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', color: '#E4E4E7' }}>
                    <CheckCircle2 size={14} color="#34D399" style={{ flexShrink: 0 }} />
                    <span>{item.chapterName}</span>
                    <span style={{ fontSize: '11.5px', color: '#71717A' }}>· {item.examTitle}</span>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Completed Tasks Sweep */}
          {doneTodos.length > 0 && (
            <section
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                padding: '12px 14px',
                borderRadius: '10px',
                background: 'rgba(255,255,255,0.03)',
                border: '1px solid var(--hairline)',
                boxShadow: 'var(--specular)',
              }}
            >
              <span style={{ fontSize: '13px', color: '#D4D4D8' }}>
                {doneTodos.length} completed {doneTodos.length === 1 ? 'task' : 'tasks'}
              </span>
              <button className="sleek-btn" style={{ padding: '5px 10px', fontSize: '12px' }} onClick={onClearDoneTodos}>
                Clear done
              </button>
            </section>
          )}

          {/* Tomorrow's Focus */}
          <section>
            <div style={{ fontSize: '12px', fontWeight: 600, color: '#A1A1AA', marginBottom: '10px' }}>
              Suggested focus
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {urgentExams.map(({ ex, pacing }) => {
                const meta = getExamMeta(ex);
                return (
                  <button
                    key={ex.id}
                    onClick={() => {
                      onClose();
                      onSelectExam(ex.id);
                    }}
                    style={{
                      width: '100%',
                      textAlign: 'left',
                      padding: '10px 12px',
                      borderRadius: '8px',
                      border: '1px solid var(--hairline)',
                      background: 'rgba(255,255,255,0.02)',
                      color: '#F4F4F5',
                      boxShadow: 'var(--specular)',
                      transition:
                        'background-color 0.24s var(--ease-out-expo), border-color 0.24s var(--ease-out-expo), color 0.24s var(--ease-out-expo), transform 0.22s var(--ease-spring), box-shadow 0.24s var(--ease-out-expo)',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      cursor: 'pointer',
                    }}
                  >
                    <span style={{ fontSize: '13px', fontWeight: 500 }}>{ex.title}</span>
                    <span className="mono" style={{ fontSize: '11.5px', color: pacing.isBehind ? '#F87171' : meta.color }}>
                      {pacing.perDay}/day
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
