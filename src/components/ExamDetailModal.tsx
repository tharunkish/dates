import React, { useState } from 'react';
import {
  X,
  Calendar,
  MapPin,
  Target,
  Plus,
  Trash2,
  Edit3,
  FileText,
  Crosshair,
  Flag,
} from 'lucide-react';
import type { ChapterStage, ExamEntry, ExamResult, SubjectKey } from '../types';
import {
  SUBJECT_LABELS,
  formatReadableDate,
  getAttentionChapters,
  getChapterStage,
  getCountdown,
  getExamMeta,
  getPacing,
  getPortionStats,
} from '../utils/examUtils';
import { ChapterRow, type ChapterPatch } from './ChapterRow';

interface ExamDetailModalProps {
  exam: ExamEntry;
  now: Date;
  onClose: () => void;
  onSetStage: (examId: string, subject: SubjectKey, chapterId: string, stage: ChapterStage) => void;
  onUpdateChapter: (examId: string, subject: SubjectKey, chapterId: string, patch: ChapterPatch) => void;
  onAddChapter: (examId: string, subject: SubjectKey, name: string) => void;
  onRemoveChapter: (examId: string, subject: SubjectKey, chapterId: string) => void;
  onEdit: (exam: ExamEntry) => void;
  onDelete: (examId: string) => void;
  onSaveResult: (examId: string, result: ExamResult | undefined) => void;
  onFocus?: (exam: ExamEntry) => void;
}

const POST_MORTEM_TAGS = ['Silly Mistakes', 'Time Pressure', 'Conceptual Gap', 'Tough Paper'];

function getDefaultOutOf(exam: ExamEntry): number {
  if (exam.result?.outOf) return exam.result.outOf;
  if (exam.category === 'KCET' || /kcet/i.test(exam.title)) return 180;
  if (exam.category === 'PREBOARD') {
    return /math|english/i.test(exam.title) ? 80 : 70;
  }
  if (exam.category === 'BOARD') return 100;
  return 300;
}

export const ExamDetailModal: React.FC<ExamDetailModalProps> = ({
  exam,
  now,
  onClose,
  onSetStage,
  onUpdateChapter,
  onAddChapter,
  onRemoveChapter,
  onEdit,
  onDelete,
  onSaveResult,
  onFocus,
}) => {
  const [newChapters, setNewChapters] = useState<Record<SubjectKey, string>>({
    physics: '',
    chemistry: '',
    maths: '',
    cs: '',
    english: '',
  });
  const [scoreStr, setScoreStr] = useState(exam.result ? String(exam.result.score) : '');
  const [outOfStr, setOutOfStr] = useState(String(getDefaultOutOf(exam)));
  const [pctileStr, setPctileStr] = useState(exam.result?.percentile !== undefined ? String(exam.result.percentile) : '');
  const [pScore, setPScore] = useState(exam.result?.physics !== undefined ? String(exam.result.physics) : '');
  const [cScore, setCScore] = useState(exam.result?.chemistry !== undefined ? String(exam.result.chemistry) : '');
  const [mScore, setMScore] = useState(exam.result?.maths !== undefined ? String(exam.result.maths) : '');
  const [tags, setTags] = useState<string[]>(exam.result?.tags ?? []);
  const [expandedKey, setExpandedKey] = useState<string | null>(null);
  const [prevExamId, setPrevExamId] = useState(exam.id);
  if (exam.id !== prevExamId) {
    setPrevExamId(exam.id);
    setExpandedKey(null);
  }

  const isCS = Boolean(exam.portions.cs?.length) || /computer science/i.test(exam.title);
  const isEnglish = Boolean(exam.portions.english?.length) || /english/i.test(exam.title);
  const visibleSubjects: SubjectKey[] = isCS
    ? ['cs']
    : isEnglish
    ? ['english']
    : ['physics', 'chemistry', 'maths'];

  const meta = getExamMeta(exam);
  const countdown = getCountdown(exam, now);
  const stats = getPortionStats(exam);
  const pacing = getPacing(exam, now);
  const attentionChapters = getAttentionChapters(exam);

  const handleAttentionClick = (subject: SubjectKey, chapterId: string) => {
    const key = `${subject}:${chapterId}`;
    setExpandedKey(key);
    requestAnimationFrame(() => {
      document
        .getElementById(`chapter-${subject}-${chapterId}`)
        ?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    });
  };

  const handleAdd = (subject: SubjectKey, e: React.FormEvent) => {
    e.preventDefault();
    const val = newChapters[subject].trim();
    if (!val) return;
    onAddChapter(exam.id, subject, val);
    setNewChapters((prev) => ({ ...prev, [subject]: '' }));
  };

  return (
    <div
      className="modal-backdrop modal-backdrop-in"
      style={{ zIndex: 50 }}
      onClick={onClose}
    >
      <div
        className="sleek-card modal-sheet modal-sheet-in"
        style={{
          maxWidth: '1080px',
          background: 'rgba(12, 13, 16, 0.94)',
          border: '1px solid var(--hairline-strong)',
          boxShadow: 'var(--specular), var(--shadow-modal)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Bar */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '16px 24px',
            borderBottom: '1px solid rgba(255, 255, 255, 0.06)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <span
              style={{
                background: meta.bg,
                color: meta.color,
                border: `1px solid ${meta.border}`,
                borderRadius: '6px',
                padding: '2px 8px',
                fontSize: '11.5px',
                fontWeight: 600,
              }}
            >
              {meta.label}
            </span>
            <span className="mono" style={{ fontSize: '12px', color: countdown.isPast ? '#71717A' : meta.color, fontWeight: 500 }}>
              {countdown.badge}
              {!countdown.isPast && ` · ${countdown.days}d ${String(countdown.hours).padStart(2, '0')}h`}
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            {onFocus && (
              <button className="sleek-btn" style={{ padding: '6px 10px', fontSize: '12px' }} onClick={() => onFocus(exam)} title="Open focus mode">
                <Crosshair size={13} /> Focus
              </button>
            )}
            <button className="sleek-btn" style={{ padding: '6px 10px', fontSize: '12px' }} onClick={() => onEdit(exam)}>
              <Edit3 size={13} /> Edit
            </button>
            <button
              className="sleek-btn sleek-btn-danger"
              style={{ padding: '6px 8px' }}
              onClick={() => {
                if (window.confirm(`Delete "${exam.title}"?`)) {
                  onDelete(exam.id);
                }
              }}
              aria-label="Delete exam"
            >
              <Trash2 size={13} />
            </button>
            <button className="sleek-btn" style={{ padding: '6px 8px' }} onClick={onClose} aria-label="Close">
              <X size={14} />
            </button>
          </div>
        </div>

        {/* Main Content */}
        <div style={{ padding: '24px 26px 28px' }}>
          <h2
            className="serif"
            style={{
              margin: '0 0 10px 0',
              fontSize: '30px',
              lineHeight: 1.15,
              fontWeight: 400,
              color: '#F4F4F5',
            }}
          >
            {exam.title}
          </h2>

          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: '16px',
              fontSize: '12.5px',
              color: '#A1A1AA',
              marginBottom: '22px',
            }}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
              <Calendar size={13} color="#71717A" /> {formatReadableDate(exam.date)}
              {exam.time ? ` · ${exam.time}` : ''}
            </span>
            {exam.venue && (
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                <MapPin size={13} color="#71717A" /> {exam.venue}
              </span>
            )}
            {exam.targetScore && (
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                <Target size={13} color="#71717A" /> Target {exam.targetScore}
              </span>
            )}
          </div>

          {exam.notes && (
            <div
              style={{
                background: 'rgba(255, 255, 255, 0.03)',
                borderRadius: '8px',
                padding: '10px 14px',
                marginBottom: '22px',
                display: 'flex',
                gap: '10px',
                alignItems: 'flex-start',
                fontSize: '13px',
                lineHeight: 1.5,
                color: '#D4D4D8',
              }}
            >
              <FileText size={14} color="#71717A" style={{ marginTop: '3px', flexShrink: 0 }} />
              <span>{exam.notes}</span>
            </div>
          )}

          {/* Syllabus Progress */}
          <div style={{ marginBottom: '22px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', color: '#A1A1AA', marginBottom: '8px' }}>
              <span>
                Syllabus
                {!countdown.isPast && pacing.remaining > 0 && (
                  <span style={{ marginLeft: '10px', color: pacing.isBehind ? '#F87171' : '#71717A' }}>
                    · {pacing.remaining} left ({pacing.perDay}/day)
                  </span>
                )}
                {!countdown.isPast && pacing.inPractice > 0 && (
                  <span style={{ marginLeft: '10px', color: '#FBBF24' }}>
                    · {pacing.remainingExclPractice} excl. practice ({pacing.perDayExclPractice}/day)
                  </span>
                )}
              </span>
              <span className="mono" style={{ color: '#F4F4F5' }}>
                {stats.done} of {stats.total} ({stats.pct}%)
              </span>
            </div>
            <div style={{ height: '4px', background: 'rgba(255,255,255,0.06)', borderRadius: '999px', overflow: 'hidden' }}>
              <div
                style={{
                  height: '100%',
                  width: `${stats.pct}%`,
                  background: meta.color,
                  borderRadius: '999px',
                  transition: 'width 0.6s var(--ease-out-expo)',
                }}
              />
            </div>
          </div>

          {/* Needs Attention strip */}
          {attentionChapters.length > 0 && (
            <div
              style={{
                background: 'rgba(251, 113, 133, 0.06)',
                border: '1px solid rgba(251, 113, 133, 0.18)',
                borderRadius: '8px',
                padding: '10px 12px',
                marginBottom: '18px',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  fontSize: '10.5px',
                  color: '#A1A1AA',
                  letterSpacing: '0.08em',
                  textTransform: 'uppercase',
                  marginBottom: '8px',
                }}
              >
                <Flag size={11} color="#FB7185" />
                <span className="mono">Needs attention · {attentionChapters.length}</span>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                {attentionChapters.map(({ subject, chapter }) => (
                  <button
                    key={`${subject}-${chapter.id}`}
                    type="button"
                    onClick={() => handleAttentionClick(subject, chapter.id)}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                      padding: '5px 9px',
                      borderRadius: '999px',
                      cursor: 'pointer',
                      border: '1px solid rgba(251, 113, 133, 0.28)',
                      background: 'rgba(251, 113, 133, 0.1)',
                      color: '#F4F4F5',
                      fontSize: '12px',
                      fontFamily: 'var(--font-sans)',
                    }}
                  >
                    <span className="mono" style={{ fontSize: '9.5px', color: '#FB7185', letterSpacing: '0.06em' }}>
                      {SUBJECT_LABELS[subject]}
                    </span>
                    <span>{chapter.name}</span>
                    {chapter.confidence === 'weak' && (
                      <span className="mono" style={{ fontSize: '9.5px', color: '#FB7185' }}>
                        Weak
                      </span>
                    )}
                    {chapter.flagged && <Flag size={10} color="#FBBF24" />}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Borderless 3-Column PCM Syllabus */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
              gap: '24px',
            }}
          >
            {visibleSubjects.map((subject) => {
              const list = exam.portions[subject] ?? [];
              const doneCount = list.filter((c) => getChapterStage(c) === 'revised').length;
              return (
                <div key={subject} style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
                      paddingBottom: '6px',
                    }}
                  >
                    <span style={{ fontSize: '12px', fontWeight: 600, color: '#F4F4F5', textTransform: 'capitalize' }}>
                      {SUBJECT_LABELS[subject].toLowerCase()}
                    </span>
                    <span className="mono" style={{ fontSize: '11px', color: '#71717A' }}>
                      {doneCount}/{list.length}
                    </span>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', flex: 1 }}>
                    {list.length === 0 ? (
                      <div style={{ fontSize: '12px', color: '#52525B', padding: '4px 0' }}>
                        No chapters
                      </div>
                    ) : (
                      list.map((chap) => {
                        const key = `${subject}:${chap.id}`;
                        return (
                          <ChapterRow
                            key={chap.id}
                            subject={subject}
                            chapter={chap}
                            now={now}
                            expanded={expandedKey === key}
                            onToggleExpand={() =>
                              setExpandedKey((prev) => (prev === key ? null : key))
                            }
                            onSetStage={(s) => onSetStage(exam.id, subject, chap.id, s)}
                            onUpdate={(patch) =>
                              onUpdateChapter(exam.id, subject, chap.id, patch)
                            }
                            onRemove={() => onRemoveChapter(exam.id, subject, chap.id)}
                          />
                        );
                      })
                    )}
                  </div>

                  <form onSubmit={(e) => handleAdd(subject, e)} style={{ display: 'flex', gap: '6px', marginTop: '4px' }}>
                    <input
                      className="sleek-input"
                      style={{ padding: '6px 9px', fontSize: '12px', background: 'rgba(255,255,255,0.02)' }}
                      placeholder={`Add ${subject}...`}
                      value={newChapters[subject]}
                      onChange={(e) =>
                        setNewChapters((prev) => ({ ...prev, [subject]: e.target.value }))
                      }
                    />
                    <button
                      type="submit"
                      className="sleek-btn"
                      style={{ padding: '6px 9px' }}
                      aria-label={`Add ${subject} chapter`}
                    >
                      <Plus size={12} />
                    </button>
                  </form>
                </div>
              );
            })}
          </div>

          {/* Log Score & Post-Mortem */}
          {exam.category !== 'DEADLINE' && (
            <div style={{ marginTop: '26px', paddingTop: '20px', borderTop: '1px solid rgba(255,255,255,0.08)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                <span style={{ fontSize: '12.5px', fontWeight: 600, color: '#F4F4F5' }}>
                  Score & Post-Mortem
                </span>
                {exam.result && (
                  <span className="mono" style={{ fontSize: '12px', color: meta.color }}>
                    {exam.result.score}/{exam.result.outOf} ({Math.round((exam.result.score / exam.result.outOf) * 100)}%)
                  </span>
                )}
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'center', marginBottom: '12px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <input
                    type="number"
                    className="sleek-input mono"
                    style={{ width: '82px', padding: '6px 8px', fontSize: '13px' }}
                    placeholder="Score"
                    value={scoreStr}
                    onChange={(e) => setScoreStr(e.target.value)}
                  />
                  <span className="mono" style={{ color: '#71717A', fontSize: '12px' }}>/</span>
                  <input
                    type="number"
                    className="sleek-input mono"
                    style={{ width: '76px', padding: '6px 8px', fontSize: '13px' }}
                    placeholder="Out of"
                    value={outOfStr}
                    onChange={(e) => setOutOfStr(e.target.value)}
                  />
                </div>

                {!isCS && !isEnglish && exam.category !== 'PREBOARD' && exam.category !== 'BOARD' && (
                  <>
                    <input
                      type="number"
                      step="0.01"
                      className="sleek-input mono"
                      style={{ width: '82px', padding: '6px 8px', fontSize: '12px' }}
                      placeholder="%ile"
                      value={pctileStr}
                      onChange={(e) => setPctileStr(e.target.value)}
                    />
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <input
                      type="number"
                      className="sleek-input mono"
                      style={{ width: '62px', padding: '6px 8px', fontSize: '12px' }}
                      placeholder="P"
                      value={pScore}
                      onChange={(e) => setPScore(e.target.value)}
                    />
                    <input
                      type="number"
                      className="sleek-input mono"
                      style={{ width: '62px', padding: '6px 8px', fontSize: '12px' }}
                      placeholder="C"
                      value={cScore}
                      onChange={(e) => setCScore(e.target.value)}
                    />
                    <input
                      type="number"
                      className="sleek-input mono"
                      style={{ width: '62px', padding: '6px 8px', fontSize: '12px' }}
                      placeholder="M"
                      value={mScore}
                      onChange={(e) => setMScore(e.target.value)}
                    />
                    </div>
                  </>
                )}

                <button
                  type="button"
                  className="sleek-btn sleek-btn-primary"
                  style={{ padding: '6px 12px', fontSize: '12px' }}
                  onClick={() => {
                    const s = parseFloat(scoreStr);
                    const o = parseFloat(outOfStr);
                    if (Number.isNaN(s) || Number.isNaN(o) || o <= 0) return;
                    onSaveResult(exam.id, {
                      score: s,
                      outOf: o,
                      ...(pctileStr !== '' ? { percentile: parseFloat(pctileStr) } : {}),
                      ...(pScore !== '' ? { physics: parseFloat(pScore) } : {}),
                      ...(cScore !== '' ? { chemistry: parseFloat(cScore) } : {}),
                      ...(mScore !== '' ? { maths: parseFloat(mScore) } : {}),
                      ...(tags.length > 0 ? { tags } : {}),
                    });
                  }}
                >
                  Save Score
                </button>
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                {POST_MORTEM_TAGS.map((tag) => {
                  const active = tags.includes(tag);
                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={() =>
                        setTags((prev) =>
                          prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
                        )
                      }
                      style={{
                        padding: '4px 9px',
                        borderRadius: '6px',
                        fontSize: '11.5px',
                        cursor: 'pointer',
                        border: `1px solid ${active ? meta.color : 'rgba(255,255,255,0.08)'}`,
                        background: active ? meta.bg : 'rgba(255,255,255,0.02)',
                        color: active ? meta.color : '#A1A1AA',
                      }}
                    >
                      {tag}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
