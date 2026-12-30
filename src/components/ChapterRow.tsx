import React, { useEffect, useRef, useState } from 'react';
import { Flag, FileText, X } from 'lucide-react';
import type { ChapterConfidence, ChapterItem, ChapterStage, SubjectKey } from '../types';
import {
  CONFIDENCE_META,
  cycleStage,
  getChapterStage,
  isChapterStale,
} from '../utils/examUtils';
import { StagePill, StageSelector } from './StageControl';

export type ChapterPatch = Partial<Pick<ChapterItem, 'confidence' | 'notes' | 'flagged'>>;

interface ChapterRowProps {
  subject: SubjectKey;
  chapter: ChapterItem;
  now: Date;
  expanded: boolean;
  onToggleExpand: () => void;
  onSetStage: (stage: ChapterStage) => void;
  onUpdate: (patch: ChapterPatch) => void;
  onRemove: () => void;
}

const CONFIDENCE_LEVELS: ChapterConfidence[] = ['weak', 'okay', 'strong'];
const FLAG_COLOR = '#FBBF24';

const labelStyle: React.CSSProperties = {
  fontSize: '10px',
  color: '#71717A',
  letterSpacing: '0.08em',
  textTransform: 'uppercase',
};

export const ChapterIndicators: React.FC<{ chapter: ChapterItem }> = ({ chapter }) => {
  const confidenceMeta = chapter.confidence ? CONFIDENCE_META[chapter.confidence] : null;
  if (!confidenceMeta && !chapter.flagged && !chapter.notes) return null;
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '7px', flexShrink: 0 }}>
      {confidenceMeta && (
        <span
          title={`Confidence: ${confidenceMeta.label}`}
          aria-label={`Confidence ${confidenceMeta.label}`}
          style={{
            width: '7px',
            height: '7px',
            borderRadius: '999px',
            background: confidenceMeta.color,
            display: 'inline-block',
          }}
        />
      )}
      {chapter.flagged && (
        <span title="Flagged for focus" aria-label="Flagged for focus" style={{ display: 'inline-flex' }}>
          <Flag size={12} color={FLAG_COLOR} />
        </span>
      )}
      {chapter.notes && (
        <span title="Has notes" aria-label="Has notes" style={{ display: 'inline-flex' }}>
          <FileText size={12} color="#71717A" />
        </span>
      )}
    </span>
  );
};

export const ChapterRow: React.FC<ChapterRowProps> = ({
  subject,
  chapter,
  now,
  expanded,
  onToggleExpand,
  onSetStage,
  onUpdate,
  onRemove,
}) => {
  const rowId = `chapter-${subject}-${chapter.id}`;
  const panelId = `${rowId}-panel`;
  const stale = isChapterStale(chapter, now);
  const stage = getChapterStage(chapter);

  const [draft, setDraft] = useState(chapter.notes ?? '');
  const [saved, setSaved] = useState(false);
  const draftRef = useRef(draft);
  const dirtyRef = useRef(false);
  const chapterRef = useRef(chapter);
  const onUpdateRef = useRef(onUpdate);
  const savedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    chapterRef.current = chapter;
  }, [chapter]);

  useEffect(() => {
    onUpdateRef.current = onUpdate;
  }, [onUpdate]);

  // Keep the draft in sync when notes change elsewhere (e.g. another device via sync)
  useEffect(() => {
    if (!dirtyRef.current) setDraft(chapter.notes ?? '');
  }, [chapter.notes]);

  // Flush unsaved notes on unmount (e.g. Esc closes the modal while focused — no blur fires)
  useEffect(() => {
    return () => {
      if (savedTimerRef.current) clearTimeout(savedTimerRef.current);
      if (!dirtyRef.current) return;
      const trimmed = draftRef.current.trim();
      if (trimmed !== (chapterRef.current.notes ?? '')) {
        onUpdateRef.current({ notes: trimmed });
      }
    };
  }, []);

  const commitNotes = () => {
    if (!dirtyRef.current) return;
    const trimmed = draftRef.current.trim();
    dirtyRef.current = false;
    if (trimmed === (chapter.notes ?? '')) {
      setDraft(trimmed);
      return;
    }
    onUpdate({ notes: trimmed });
    setSaved(true);
    if (savedTimerRef.current) clearTimeout(savedTimerRef.current);
    savedTimerRef.current = setTimeout(() => setSaved(false), 1500);
  };

  return (
    <div id={rowId}>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '8px',
          padding: '6px 4px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flex: 1, minWidth: 0 }}>
          <span
            key={stage}
            className="stage-pop"
            style={{ display: 'inline-flex', flexShrink: 0 }}
          >
            <StagePill
              stage={stage}
              onClick={() => onSetStage(cycleStage(getChapterStage(chapter)))}
            />
          </span>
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
            onClick={onToggleExpand}
            aria-expanded={expanded}
            aria-controls={panelId}
            style={{
              background: 'none',
              border: 'none',
              color: stage === 'revised' ? (stale ? '#FBBF24' : '#71717A') : '#E4E4E7',
              cursor: 'pointer',
              textAlign: 'left',
              fontSize: '13px',
              fontFamily: 'var(--font-sans)',
              padding: 0,
              flex: 1,
              minWidth: 0,
            }}
          >
            {chapter.name}
          </button>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '7px', flexShrink: 0 }}>
          <ChapterIndicators chapter={chapter} />
          <button
            onClick={onRemove}
            aria-label="Remove chapter"
            style={{
              background: 'none',
              border: 'none',
              color: '#52525B',
              cursor: 'pointer',
              padding: '2px',
            }}
          >
            <X size={12} />
          </button>
        </div>
      </div>

      <div className="accordion" data-open={expanded ? 'true' : 'false'}>
        <div className="accordion-inner">
          <div
            id={panelId}
            aria-hidden={!expanded}
            style={{
              background: 'var(--surface-2)',
              border: '1px solid var(--hairline-strong)',
              borderRadius: '10px',
              boxShadow: 'var(--specular)',
              padding: '14px',
              margin: '6px 0 10px',
              display: 'flex',
              flexDirection: 'column',
              gap: '12px',
              visibility: expanded ? 'visible' : 'hidden',
              pointerEvents: expanded ? 'auto' : 'none',
              transition: expanded ? 'visibility 0s' : 'visibility 0s linear 0.26s',
            }}
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <span className="mono" style={labelStyle}>
                Stage
              </span>
              <StageSelector stage={stage} onChange={onSetStage} />
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <span className="mono" style={labelStyle}>
                Confidence
              </span>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                {CONFIDENCE_LEVELS.map((level) => {
                  const meta = CONFIDENCE_META[level];
                  const active = chapter.confidence === level;
                  return (
                    <button
                      key={level}
                      type="button"
                      aria-pressed={active}
                      onClick={() => onUpdate({ confidence: active ? undefined : level })}
                      style={{
                        padding: '5px 11px',
                        borderRadius: '7px',
                        fontSize: '12px',
                        cursor: 'pointer',
                        border: `1px solid ${active ? meta.color : 'rgba(255,255,255,0.09)'}`,
                        background: active ? meta.bg : 'rgba(255,255,255,0.025)',
                        color: active ? meta.color : '#A1A1AA',
                        transform: active ? 'scale(1.04)' : 'scale(1)',
                        transition:
                          'transform 0.22s var(--ease-spring), background-color 0.24s var(--ease-out-expo), border-color 0.24s var(--ease-out-expo), color 0.24s var(--ease-out-expo)',
                      }}
                    >
                      {meta.label}
                    </button>
                  );
                })}
                <button
                  type="button"
                  aria-pressed={Boolean(chapter.flagged)}
                  onClick={() => onUpdate({ flagged: !chapter.flagged })}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px',
                    padding: '5px 11px',
                    borderRadius: '7px',
                    fontSize: '12px',
                    cursor: 'pointer',
                    border: `1px solid ${chapter.flagged ? FLAG_COLOR : 'rgba(255,255,255,0.09)'}`,
                    background: chapter.flagged ? 'rgba(251, 191, 36, 0.14)' : 'rgba(255,255,255,0.025)',
                    color: chapter.flagged ? FLAG_COLOR : '#A1A1AA',
                    transform: chapter.flagged ? 'scale(1.04)' : 'scale(1)',
                    transition:
                      'transform 0.22s var(--ease-spring), background-color 0.24s var(--ease-out-expo), border-color 0.24s var(--ease-out-expo), color 0.24s var(--ease-out-expo)',
                  }}
                >
                  <Flag size={11} />
                  {chapter.flagged ? 'Flagged' : 'Flag for focus'}
                </button>
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="mono" style={labelStyle}>
                  Notes
                </span>
                {saved && (
                  <span style={{ fontSize: '10.5px', color: '#34D399' }}>Saved</span>
                )}
              </div>
              <textarea
                className="sleek-textarea"
                rows={3}
                style={{ fontSize: '12.5px', padding: '10px 12px', resize: 'vertical', width: '100%', boxSizing: 'border-box' }}
                placeholder="Doubts, formulas, slips to revisit…"
                aria-label={`${chapter.name} notes`}
                value={draft}
                onChange={(e) => {
                  setDraft(e.target.value);
                  draftRef.current = e.target.value;
                  dirtyRef.current = true;
                  setSaved(false);
                }}
                onBlur={commitNotes}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
