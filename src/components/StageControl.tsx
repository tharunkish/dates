import React, { useState } from 'react';
import type { ChapterStage } from '../types';
import { STAGE_META, STAGE_ORDER } from '../utils/examUtils';

export function StagePill({
  stage,
  onClick,
  arrow,
  compact,
}: {
  stage: ChapterStage;
  onClick?: () => void;
  arrow?: boolean;
  compact?: boolean;
}) {
  const [pressed, setPressed] = useState(false);
  const meta = STAGE_META[stage];
  const label = arrow ? `→ ${meta.label}` : meta.label;
  const title = `Stage: ${meta.label}`;

  const style: React.CSSProperties = {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '4px',
    fontSize: compact ? '10px' : '11px',
    padding: compact ? '2px 7px' : '3px 8px',
    borderRadius: '999px',
    background: meta.bg,
    color: meta.color,
    border: `1px solid ${meta.border}`,
    whiteSpace: 'nowrap',
    cursor: onClick ? 'pointer' : 'default',
    fontFamily: 'var(--font-sans)',
    lineHeight: 1.3,
    boxShadow: 'var(--specular)',
    transition:
      'background-color 240ms var(--ease-out-expo), border-color 240ms var(--ease-out-expo), color 240ms var(--ease-out-expo), transform 200ms var(--ease-spring), box-shadow 240ms var(--ease-out-expo)',
    transform: onClick && pressed ? 'scale(0.94)' : undefined,
  };

  if (onClick) {
    return (
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onClick();
        }}
        onMouseDown={() => setPressed(true)}
        onMouseUp={() => setPressed(false)}
        onMouseLeave={() => setPressed(false)}
        onTouchStart={() => setPressed(true)}
        onTouchEnd={() => setPressed(false)}
        onTouchCancel={() => setPressed(false)}
        title={title}
        aria-label={title}
        style={style}
      >
        {label}
      </button>
    );
  }

  return (
    <span title={title} aria-label={title} style={style}>
      {label}
    </span>
  );
}

export function StageSelector({
  stage,
  onChange,
}: {
  stage: ChapterStage;
  onChange: (stage: ChapterStage) => void;
}) {
  const [pressedStage, setPressedStage] = useState<ChapterStage | null>(null);
  return (
    <div
      role="group"
      aria-label="Chapter stage"
      style={{
        display: 'inline-flex',
        alignItems: 'stretch',
        gap: '4px',
        flexWrap: 'wrap',
      }}
    >
      {STAGE_ORDER.map((s) => {
        const meta = STAGE_META[s];
        const active = stage === s;
        const pressed = pressedStage === s;
        return (
          <button
            key={s}
            type="button"
            aria-pressed={active}
            title={meta.label}
            onClick={() => onChange(s)}
            onMouseDown={() => setPressedStage(s)}
            onMouseUp={() => setPressedStage(null)}
            onMouseLeave={() => setPressedStage(null)}
            onTouchStart={() => setPressedStage(s)}
            onTouchEnd={() => setPressedStage(null)}
            onTouchCancel={() => setPressedStage(null)}
            style={{
              padding: '4px 9px',
              borderRadius: '6px',
              fontSize: '11.5px',
              cursor: 'pointer',
              border: `1px solid ${active ? meta.color : 'var(--hairline)'}`,
              background: active ? meta.bg : 'rgba(255,255,255,0.02)',
              color: active ? meta.color : '#A1A1AA',
              fontFamily: 'var(--font-sans)',
              whiteSpace: 'nowrap',
              boxShadow: active ? 'var(--specular)' : undefined,
              transition:
                'background-color 240ms var(--ease-out-expo), border-color 240ms var(--ease-out-expo), color 240ms var(--ease-out-expo), transform 200ms var(--ease-spring), box-shadow 240ms var(--ease-out-expo)',
              transform: pressed ? 'scale(0.94)' : undefined,
            }}
          >
            <span
              key={`${s}-${active ? 'on' : 'off'}`}
              className={active ? 'stage-pop' : undefined}
              style={{ display: 'inline-block' }}
            >
              {meta.label}
            </span>
          </button>
        );
      })}
    </div>
  );
}
