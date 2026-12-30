import React, { useEffect, useMemo, useState } from 'react';
import { CheckSquare, Maximize2, Minimize2, Pause, Play, X } from 'lucide-react';
import type { ActiveSession } from '../types';
import { getActiveElapsedSeconds } from '../utils/sessionUtils';
import { STAGE_META, SUBJECT_META } from '../utils/examUtils';
import { StagePill } from './StageControl';

export interface SessionBarProps {
  active: ActiveSession;
  onTogglePause: () => void;
  onChangeMode: (mode: 'open' | 'countdown', durationSeconds?: number) => void;
  onFinish: (mode: 'complete' | 'stop' | 'discard', finalQuestions: number) => void;
}

const PRESETS: Array<{ label: string; mode: 'open' | 'countdown'; durationSeconds?: number }> = [
  { label: 'Open', mode: 'open' },
  { label: '25m', mode: 'countdown', durationSeconds: 25 * 60 },
  { label: '45m', mode: 'countdown', durationSeconds: 45 * 60 },
  { label: '60m', mode: 'countdown', durationSeconds: 60 * 60 },
  { label: '90m', mode: 'countdown', durationSeconds: 90 * 60 },
];

function formatClock(totalSeconds: number): string {
  const total = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const mm = String(m).padStart(2, '0');
  const ss = String(s).padStart(2, '0');
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

function formatDuration(totalSeconds: number): string {
  const total = Math.max(0, Math.floor(totalSeconds));
  if (total < 60) return `${total}s`;
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) return m > 0 ? `${h}h ${String(m).padStart(2, '0')}m` : `${h}h ${String(s).padStart(2, '0')}s`;
  return s > 0 ? `${m}m ${String(s).padStart(2, '0')}s` : `${m}m`;
}

function parseQuestions(value: string): number {
  const n = Number.parseInt(value, 10);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
}

export const SessionBar: React.FC<SessionBarProps> = ({
  active,
  onTogglePause,
  onChangeMode,
  onFinish,
}) => {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [expanded, setExpanded] = useState(false);
  const [finishOpen, setFinishOpen] = useState(false);
  const [questionsInput, setQuestionsInput] = useState('');

  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const elapsed = useMemo(
    () => Math.max(0, Math.floor(getActiveElapsedSeconds(active, nowMs))),
    [active, nowMs]
  );

  const durationSeconds = active.durationSeconds ?? 0;
  const isCountdown = active.mode === 'countdown' && durationSeconds > 0;
  const remaining = isCountdown ? Math.max(0, durationSeconds - elapsed) : elapsed;
  const progress = isCountdown ? Math.min(1, Math.max(0, elapsed / durationSeconds)) : 0;
  const isPaused = active.pausedAt != null;
  const isTimeUp = isCountdown && remaining === 0;

  const subjectMeta = SUBJECT_META[active.subject];
  const stageLabel = STAGE_META[active.targetStage].label;
  const parsedQuestions = parseQuestions(questionsInput);

  const openFinish = () => {
    setQuestionsInput(active.questions > 0 ? String(Math.floor(active.questions)) : '');
    setFinishOpen(true);
  };

  const closeFinish = () => setFinishOpen(false);

  const addQuestions = (delta: number) => {
    setQuestionsInput((prev) => String(Math.max(0, parseQuestions(prev) + delta)));
  };

  const clearQuestions = () => setQuestionsInput('');

  const handlePreset = (mode: 'open' | 'countdown', presetDuration?: number) => {
    if (mode === 'open') onChangeMode('open');
    else onChangeMode('countdown', presetDuration);
  };

  const isActivePreset = (mode: 'open' | 'countdown', presetDuration?: number): boolean => {
    const currentMode = active.mode === 'countdown' ? 'countdown' : 'open';
    if (mode === 'open') return currentMode === 'open';
    return currentMode === 'countdown' && durationSeconds === presetDuration;
  };

  return (
    <>
      {/* ---- Slim floating pill ---- */}
      <div
        role="region"
        aria-label={`Active study session: ${active.chapterName}`}
        className="sleek-card session-pill-in sessionbar-pill"
        style={{
          position: 'fixed',
          right: '16px',
          bottom: 'calc(16px + env(safe-area-inset-bottom))',
          zIndex: 45,
          width: 'min(380px, calc(100vw - 24px))',
          maxWidth: 'calc(100vw - 24px)',
          padding: '10px 12px 12px',
          background: 'rgba(12, 13, 17, 0.94)',
          backdropFilter: 'blur(16px)',
          border: '1px solid var(--hairline-strong)',
          borderRadius: '999px',
          boxShadow: 'var(--specular), 0 16px 40px rgba(0,0,0,0.55)',
          overflow: 'hidden',
          display: expanded || finishOpen ? 'none' : 'block',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
          <span
            className={isPaused ? undefined : 'pulse-dot'}
            style={{
              width: '7px',
              height: '7px',
              borderRadius: '999px',
              background: isPaused ? '#F59E0B' : '#34D399',
              opacity: isPaused ? 0.55 : 1,
              flexShrink: 0,
            }}
            aria-hidden="true"
          />
          <span
            className="mono"
            aria-live="off"
            style={{
              fontSize: '16px',
              fontWeight: 600,
              lineHeight: 1,
              color: isTimeUp ? '#FBBF24' : '#F4F4F5',
              flexShrink: 0,
            }}
          >
            {formatClock(remaining)}
          </span>
          <span
            className="mono"
            style={{
              fontSize: '9.5px',
              fontWeight: 700,
              letterSpacing: '0.06em',
              color: subjectMeta.color,
              background: 'rgba(255,255,255,0.04)',
              border: '1px solid rgba(255,255,255,0.08)',
              borderRadius: '6px',
              padding: '2px 6px',
              whiteSpace: 'nowrap',
              flexShrink: 0,
            }}
          >
            {subjectMeta.short}
          </span>
          <span
            title={active.chapterName}
            style={{
              flex: 1,
              minWidth: 0,
              fontSize: '13px',
              lineHeight: 1.3,
              color: '#D4D4D8',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {active.chapterName}
          </span>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', flexShrink: 0 }}>
            <button
              type="button"
              className="sleek-btn"
              style={{ padding: '6px 8px', borderRadius: '999px' }}
              onClick={onTogglePause}
              aria-label={isPaused ? 'Resume session' : 'Pause session'}
              title={isPaused ? 'Resume' : 'Pause'}
            >
              {isPaused ? <Play size={13} /> : <Pause size={13} />}
            </button>
            <button
              type="button"
              className="sleek-btn"
              style={{ padding: '6px 8px', borderRadius: '999px' }}
              onClick={() => setExpanded(true)}
              aria-label="Expand focus view"
              title="Expand"
            >
              <Maximize2 size={13} />
            </button>
            <button
              type="button"
              className="sleek-btn sleek-btn-primary"
              style={{ padding: '6px 8px', borderRadius: '999px' }}
              onClick={openFinish}
              aria-label="Finish session"
              title="Finish"
            >
              <CheckSquare size={13} />
            </button>
          </div>
        </div>
        {isCountdown && (
          <div
            aria-hidden="true"
            style={{
              marginTop: '9px',
              height: '2px',
              borderRadius: '999px',
              background: 'rgba(255,255,255,0.08)',
              overflow: 'hidden',
            }}
          >
            <div
              style={{
                height: '100%',
                width: `${progress * 100}%`,
                background: subjectMeta.color,
                borderRadius: '999px',
                transition: 'width 1s linear',
                willChange: 'width',
              }}
            />
          </div>
        )}
      </div>

      <style>{`@media (max-width: 640px) { .sessionbar-pill { left: 12px !important; right: 12px !important; width: auto !important; max-width: none !important; bottom: calc(76px + env(safe-area-inset-bottom)) !important; border-radius: 16px !important; } }`}</style>

      {/* ---- Expanded focus overlay ---- */}
      {expanded && !finishOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Focus: ${active.chapterName}`}
          className="session-overlay-in"
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 60,
            background: 'rgba(7,8,11,0.96)',
            backdropFilter: 'blur(20px)',
            overflowY: 'auto',
          }}
        >
          <div
            aria-hidden="true"
            className={isPaused ? undefined : 'clock-breathe'}
            style={{
              position: 'absolute',
              inset: 0,
              pointerEvents: 'none',
              background: `radial-gradient(ellipse 70% 50% at 50% 38%, ${subjectMeta.color}14 0%, transparent 70%)`,
              opacity: isPaused ? 0.32 : 1,
              transition: 'opacity 420ms var(--ease-out-expo)',
              willChange: 'opacity, transform',
            }}
          />
          <div
            style={{
              position: 'relative',
              minHeight: '100%',
              display: 'flex',
              flexDirection: 'column',
              padding: 'calc(18px + env(safe-area-inset-top)) 20px calc(28px + env(safe-area-inset-bottom))',
              maxWidth: '760px',
              margin: '0 auto',
              width: '100%',
              boxSizing: 'border-box',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', flexWrap: 'wrap' }}>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <span
                  className="mono"
                  style={{
                    fontSize: '10px',
                    fontWeight: 700,
                    letterSpacing: '0.08em',
                    color: subjectMeta.color,
                    background: 'rgba(255,255,255,0.04)',
                    border: '1px solid rgba(255,255,255,0.1)',
                    borderRadius: '6px',
                    padding: '3px 8px',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {subjectMeta.label}
                </span>
                <StagePill stage={active.targetStage} arrow compact />
                {isPaused && (
                  <span className="mono" style={{ fontSize: '10px', letterSpacing: '0.08em', color: '#F59E0B' }}>
                    PAUSED
                  </span>
                )}
              </div>
              <button
                type="button"
                className="sleek-btn"
                style={{ padding: '7px 10px', borderRadius: '999px' }}
                onClick={() => setExpanded(false)}
                aria-label="Collapse focus view"
                title="Collapse"
              >
                <Minimize2 size={13} /> <span style={{ fontSize: '12px' }}>Collapse</span>
              </button>
            </div>

            <div
              style={{
                flex: 1,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                textAlign: 'center',
                padding: '40px 0 28px',
                gap: '18px',
              }}
            >
              <h2
                className="serif"
                title={active.chapterName}
                style={{
                  margin: 0,
                  fontSize: 'clamp(28px, 5vw, 44px)',
                  lineHeight: 1.12,
                  fontWeight: 400,
                  color: '#F4F4F5',
                  maxWidth: '640px',
                }}
              >
                {active.chapterName}
              </h2>

              <div
                className="mono"
                aria-live="off"
                style={{
                  fontSize: 'clamp(56px, 14vw, 96px)',
                  fontWeight: 500,
                  lineHeight: 1,
                  letterSpacing: '-0.03em',
                  color: isTimeUp ? '#FBBF24' : '#F4F4F5',
                }}
              >
                {formatClock(remaining)}
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '9px' }}>
                <span style={{ fontSize: '10px', letterSpacing: '0.1em', color: '#71717A' }}>
                  {isCountdown ? `${formatDuration(elapsed)} elapsed` : 'Open timer'}
                </span>
                <div
                  role="group"
                  aria-label="Timer mode"
                  style={{ display: 'inline-flex', gap: '6px', flexWrap: 'wrap', justifyContent: 'center' }}
                >
                  {PRESETS.map((p) => {
                    const activePreset = isActivePreset(p.mode, p.durationSeconds);
                    return (
                      <button
                        key={`${p.label}${activePreset ? ':on' : ''}`}
                        type="button"
                        className={`sleek-btn mono${activePreset ? ' stage-pop' : ''}`}
                        aria-pressed={activePreset}
                        onClick={() => handlePreset(p.mode, p.durationSeconds)}
                        style={{
                          padding: '7px 14px',
                          fontSize: '12px',
                          borderRadius: '999px',
                          borderColor: activePreset ? subjectMeta.color : 'var(--hairline)',
                          color: activePreset ? subjectMeta.color : '#A1A1AA',
                          background: activePreset ? 'rgba(255,255,255,0.06)' : undefined,
                          boxShadow: activePreset ? 'var(--specular)' : undefined,
                          transition:
                            'background-color 220ms var(--ease-out-expo), border-color 220ms var(--ease-out-expo), color 200ms var(--ease-out-expo), transform 220ms var(--ease-spring), box-shadow 220ms var(--ease-out-expo)',
                        }}
                      >
                        {p.label}
                      </button>
                    );
                  })}
                </div>
                {isCountdown && (
                  <div
                    aria-hidden="true"
                    style={{
                      width: 'min(420px, 80vw)',
                      height: '2px',
                      borderRadius: '999px',
                      background: 'rgba(255,255,255,0.08)',
                      overflow: 'hidden',
                    }}
                  >
                    <div
                      style={{
                        height: '100%',
                        width: `${progress * 100}%`,
                        background: subjectMeta.color,
                        borderRadius: '999px',
                        transition: 'width 1s linear',
                        willChange: 'width',
                      }}
                    />
                  </div>
                )}
                {isTimeUp && (
                  <span style={{ fontSize: '13px', color: '#FBBF24' }}>
                    Time&apos;s up — wrap up &amp; log
                  </span>
                )}
              </div>

              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '9px', flexWrap: 'wrap', justifyContent: 'center', marginTop: '6px' }}>
                <button
                  type="button"
                  className="sleek-btn"
                  onClick={onTogglePause}
                  style={{ padding: '10px 20px', fontSize: '13.5px', borderRadius: '999px' }}
                >
                  {isPaused ? <Play size={15} /> : <Pause size={15} />}
                  {isPaused ? 'Resume' : 'Pause'}
                </button>
                <button
                  type="button"
                  className="sleek-btn sleek-btn-primary"
                  onClick={openFinish}
                  style={{ padding: '10px 20px', fontSize: '13.5px', borderRadius: '999px' }}
                >
                  <CheckSquare size={15} /> Finish
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ---- Finish log sheet ---- */}
      {finishOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Finish session"
          className="modal-backdrop-in"
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 70,
            background: 'rgba(7,8,11,0.72)',
            backdropFilter: 'blur(10px)',
            display: 'flex',
            alignItems: 'flex-end',
            justifyContent: 'center',
          }}
          onClick={closeFinish}
        >
          <div
            className="sleek-card modal-sheet-in"
            onClick={(e) => e.stopPropagation()}
            style={{
              width: 'min(480px, 100vw)',
              maxHeight: '92dvh',
              overflowY: 'auto',
              background: 'rgba(16, 17, 21, 0.98)',
              border: '1px solid var(--hairline-strong)',
              borderBottom: 'none',
              borderRadius: '20px 20px 0 0',
              padding: '14px 20px calc(22px + env(safe-area-inset-bottom))',
              boxShadow: 'var(--specular), var(--shadow-modal), 0 -18px 50px rgba(0,0,0,0.6)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px' }}>
              <span className="mono" style={{ fontSize: '10px', letterSpacing: '0.12em', color: '#71717A' }}>
                FINISH SESSION
              </span>
              <button
                type="button"
                className="sleek-btn"
                style={{ padding: '6px 8px', borderRadius: '999px' }}
                onClick={closeFinish}
                aria-label="Cancel and close"
                title="Close"
              >
                <X size={13} />
              </button>
            </div>

            <div style={{ display: 'flex', alignItems: 'flex-end', gap: '12px', marginTop: '16px', flexWrap: 'wrap' }}>
              <span
                className="mono"
                style={{ fontSize: '30px', fontWeight: 600, lineHeight: 1, color: '#F4F4F5' }}
              >
                {formatDuration(elapsed)}
              </span>
              <span style={{ fontSize: '12.5px', color: '#A1A1AA', paddingBottom: '2px' }}>
                {isCountdown ? `${formatClock(remaining)} remaining` : 'logged time'}
              </span>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '12px', flexWrap: 'wrap', minWidth: 0 }}>
              <span
                className="mono"
                style={{
                  fontSize: '9.5px',
                  fontWeight: 700,
                  letterSpacing: '0.06em',
                  color: subjectMeta.color,
                  background: 'rgba(255,255,255,0.04)',
                  border: '1px solid rgba(255,255,255,0.08)',
                  borderRadius: '6px',
                  padding: '2px 6px',
                  whiteSpace: 'nowrap',
                  flexShrink: 0,
                }}
              >
                {subjectMeta.short}
              </span>
              <span
                title={active.chapterName}
                style={{
                  flex: 1,
                  minWidth: 0,
                  fontSize: '14px',
                  color: '#F4F4F5',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {active.chapterName}
              </span>
              <StagePill stage={active.targetStage} arrow compact />
            </div>

            <label
              htmlFor="sessionbar-questions"
              style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#A1A1AA', marginTop: '22px', marginBottom: '8px' }}
            >
              Questions solved <span style={{ fontWeight: 400, color: '#71717A' }}>(optional)</span>
            </label>
            <input
              id="sessionbar-questions"
              className="sleek-input mono"
              style={{ fontSize: '16px', textAlign: 'center', fontVariantNumeric: 'tabular-nums' }}
              type="number"
              inputMode="numeric"
              min={0}
              step={1}
              placeholder="0"
              value={questionsInput}
              onChange={(e) => setQuestionsInput(e.target.value)}
            />
            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginTop: '9px' }}>
              {[5, 10, 20].map((n) => (
                <button
                  key={n}
                  type="button"
                  className="sleek-btn mono"
                  style={{
                    padding: '6px 13px',
                    fontSize: '12px',
                    borderRadius: '999px',
                    borderColor: 'var(--hairline)',
                    boxShadow: 'var(--specular)',
                    transition:
                      'background-color 220ms var(--ease-out-expo), border-color 220ms var(--ease-out-expo), color 200ms var(--ease-out-expo), transform 220ms var(--ease-spring), box-shadow 220ms var(--ease-out-expo)',
                  }}
                  onClick={() => addQuestions(n)}
                >
                  +{n}
                </button>
              ))}
              <button
                type="button"
                className="sleek-btn"
                style={{
                  padding: '6px 13px',
                  fontSize: '12px',
                  borderRadius: '999px',
                  borderColor: 'var(--hairline)',
                  boxShadow: 'var(--specular)',
                  transition:
                    'background-color 220ms var(--ease-out-expo), border-color 220ms var(--ease-out-expo), color 200ms var(--ease-out-expo), transform 220ms var(--ease-spring), box-shadow 220ms var(--ease-out-expo)',
                }}
                disabled={questionsInput === ''}
                onClick={clearQuestions}
              >
                Clear
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '24px' }}>
              <button
                type="button"
                className="sleek-btn sleek-btn-primary"
                style={{ width: '100%', padding: '12px 16px', fontSize: '14px', borderRadius: '10px' }}
                onClick={() => onFinish('complete', parsedQuestions)}
              >
                Save &amp; mark {stageLabel}
              </button>
              <button
                type="button"
                className="sleek-btn"
                style={{ width: '100%', padding: '11px 16px', fontSize: '13.5px', borderRadius: '10px' }}
                onClick={() => onFinish('stop', parsedQuestions)}
              >
                Save time only
              </button>
              <button
                type="button"
                onClick={() => onFinish('discard', 0)}
                style={{
                  alignSelf: 'center',
                  marginTop: '4px',
                  padding: '6px 10px',
                  background: 'none',
                  border: 'none',
                  color: '#F87171',
                  fontSize: '12.5px',
                  fontFamily: 'var(--font-sans)',
                  cursor: 'pointer',
                  opacity: 0.85,
                }}
              >
                Discard
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default SessionBar;
