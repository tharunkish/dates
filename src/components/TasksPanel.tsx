import React, { useRef, useState } from 'react';
import { Pin, X, ChevronDown, ChevronRight, Check } from 'lucide-react';
import type { TodoItem } from '../types';

interface TasksPanelProps {
  todos: TodoItem[];
  onAdd: (text: string) => void;
  onToggle: (id: string) => void;
  onPin: (id: string) => void;
  onEdit: (id: string, text: string) => void;
  onDelete: (id: string) => void;
  onClearDone: () => void;
  compact?: boolean;
}

const TAG_COLORS: Record<string, { color: string; bg: string; border: string }> = {
  '#phy': { color: '#38BDF8', bg: 'rgba(56, 189, 248, 0.12)', border: 'rgba(56, 189, 248, 0.28)' },
  '#chem': { color: '#34D399', bg: 'rgba(52, 211, 153, 0.12)', border: 'rgba(52, 211, 153, 0.28)' },
  '#math': { color: '#FB923C', bg: 'rgba(251, 146, 60, 0.12)', border: 'rgba(251, 146, 60, 0.28)' },
  '#maths': { color: '#FB923C', bg: 'rgba(251, 146, 60, 0.12)', border: 'rgba(251, 146, 60, 0.28)' },
  '#cs': { color: '#A78BFA', bg: 'rgba(167, 139, 250, 0.12)', border: 'rgba(167, 139, 250, 0.28)' },
  '#english': { color: '#F472B6', bg: 'rgba(244, 114, 182, 0.12)', border: 'rgba(244, 114, 182, 0.28)' },
  '#eng': { color: '#F472B6', bg: 'rgba(244, 114, 182, 0.12)', border: 'rgba(244, 114, 182, 0.28)' },
  '#err': { color: '#F87171', bg: 'rgba(248, 113, 113, 0.12)', border: 'rgba(248, 113, 113, 0.28)' },
};

function renderTextWithTags(text: string) {
  if (typeof text !== 'string') return null;
  const parts = text.split(/(#[a-zA-Z0-9_-]+)/g);
  return parts.map((part, idx) => {
    const lower = part.toLowerCase();
    const tagStyle = TAG_COLORS[lower];
    if (tagStyle) {
      return (
        <span
          key={idx}
          className="mono"
          style={{
            fontSize: '10px',
            fontWeight: 600,
            padding: '1px 5px',
            borderRadius: '4px',
            background: tagStyle.bg,
            color: tagStyle.color,
            border: `1px solid ${tagStyle.border}`,
            margin: '0 2px',
          }}
        >
          {part}
        </span>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

export const TasksPanel: React.FC<TasksPanelProps> = ({
  todos,
  onAdd,
  onToggle,
  onPin,
  onEdit,
  onDelete,
  onClearDone,
  compact = false,
}) => {
  const [input, setInput] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState('');
  const [showDone, setShowDone] = useState(false);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [inputFocused, setInputFocused] = useState(false);
  const editCancelledRef = useRef(false);
  const editCommittedRef = useRef(false);

  const hit = compact ? 28 : 44;
  const boxSize = compact ? 15 : 18;

  const byRecency = (a: TodoItem, b: TodoItem) =>
    (b.createdAt ?? 0) - (a.createdAt ?? 0) || b.id.localeCompare(a.id);

  const visible = todos.filter((t) => !t.deleted);
  const activeTodos = visible
    .filter((t) => !t.done)
    .sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)) || byRecency(a, b));
  const doneTodos = visible.filter((t) => t.done).sort(byRecency);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const val = input.trim();
    if (!val) return;
    onAdd(val);
    setInput('');
  };

  const startEdit = (t: TodoItem) => {
    editCancelledRef.current = false;
    editCommittedRef.current = false;
    setEditingId(t.id);
    setEditingText(t.text);
  };

  const commitEdit = (id: string) => {
    if (editCancelledRef.current || editCommittedRef.current) return;
    editCommittedRef.current = true;
    const val = editingText.trim();
    if (val) onEdit(id, val);
    setEditingId(null);
  };

  const cancelEdit = () => {
    editCancelledRef.current = true;
    setEditingId(null);
  };

  const iconBtnStyle: React.CSSProperties = {
    background: 'none',
    border: 'none',
    cursor: 'pointer',
    padding: 0,
    width: hit,
    height: hit,
    minWidth: hit,
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    borderRadius: '6px',
  };

  const renderCheckbox = (t: TodoItem, doneVisual: boolean) => (
    <button
      onClick={() => onToggle(t.id)}
      aria-label={doneVisual ? `Mark task as not done: ${t.text}` : `Mark task as done: ${t.text}`}
      aria-pressed={t.done}
      style={{
        ...iconBtnStyle,
        width: hit,
        height: hit,
        transition: 'transform 180ms var(--ease-spring)',
      }}
      onMouseDown={(e) => {
        e.currentTarget.style.transform = 'scale(0.94)';
      }}
      onMouseUp={(e) => {
        e.currentTarget.style.transform = '';
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.transform = '';
      }}
      onTouchStart={(e) => {
        e.currentTarget.style.transform = 'scale(0.94)';
      }}
      onTouchEnd={(e) => {
        e.currentTarget.style.transform = '';
      }}
      onTouchCancel={(e) => {
        e.currentTarget.style.transform = '';
      }}
    >
      <span
        key={String(doneVisual)}
        className="stage-pop"
        style={{
          width: `${boxSize}px`,
          height: `${boxSize}px`,
          borderRadius: '4px',
          border: `1px solid ${doneVisual ? '#34D399' : t.pinned ? '#FB923C' : 'rgba(255,255,255,0.24)'}`,
          background: doneVisual ? 'rgba(52, 211, 153, 0.18)' : 'transparent',
          color: '#34D399',
          fontSize: '10px',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          boxShadow: doneVisual ? 'var(--specular)' : undefined,
          transition:
            'background-color 240ms var(--ease-out-expo), border-color 240ms var(--ease-out-expo)',
        }}
      >
        {doneVisual ? '\u2713' : ''}
      </span>
    </button>
  );

  return (
    <div
      className="sleek-card"
      style={{
        padding: compact ? '12px 14px' : '14px 16px',
        display: 'flex',
        flexDirection: 'column',
        gap: '10px',
        flex: compact ? '1 1 auto' : undefined,
        minHeight: compact ? '168px' : undefined,
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span style={{ fontSize: '12px', fontWeight: 600, color: '#A1A1AA' }}>
          Tasks{activeTodos.length > 0 ? ` \u00b7 ${activeTodos.length}` : ''}
        </span>
        {doneTodos.length > 0 && (
          <button
            onClick={() => {
              if (window.confirm(`Clear ${doneTodos.length} completed task(s)?`)) onClearDone();
            }}
            style={{
              background: 'none',
              border: 'none',
              color: '#71717A',
              fontSize: '11.5px',
              cursor: 'pointer',
              padding: '4px 8px',
              minHeight: compact ? '28px' : '44px',
              borderRadius: '6px',
            }}
          >
            Clear
          </button>
        )}
      </div>

      <form
        onSubmit={handleSubmit}
        style={{
          borderRadius: '9px',
          background: 'var(--surface-2)',
          border: `1px solid ${inputFocused ? 'var(--hairline-strong)' : 'var(--hairline)'}`,
          boxShadow: 'var(--specular), inset 0 1px 2px rgba(0, 0, 0, 0.45)',
          transition:
            'border-color 220ms var(--ease-out-expo), background-color 220ms var(--ease-out-expo), box-shadow 220ms var(--ease-out-expo)',
        }}
      >
        <input
          className="sleek-input"
          style={{
            padding: compact ? '7px 10px' : '10px 12px',
            fontSize: compact ? '12.5px' : '16px',
            minHeight: compact ? undefined : '44px',
            background: 'transparent',
            border: 'none',
            boxShadow: 'none',
          }}
          placeholder="New task"
          aria-label="New task"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onFocus={() => setInputFocused(true)}
          onBlur={() => setInputFocused(false)}
        />
      </form>

      <div style={{ flex: '1 1 auto', minHeight: 0, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '4px' }}>
        {activeTodos.length === 0 && doneTodos.length === 0 && (
          <div style={{ fontSize: '12px', color: '#52525B', padding: '6px 4px' }}>
            No tasks yet. Add one above.
          </div>
        )}

        {activeTodos.map((t, index) => (
          <div
            key={t.id}
            className="stagger-item"
            style={
              {
                ['--i' as string]: index,
                display: 'flex',
                alignItems: 'center',
                gap: '2px',
                padding: '2px 2px',
                borderRadius: '6px',
                border: '1px solid transparent',
                background:
                  t.pinned
                    ? 'rgba(251, 146, 60, 0.05)'
                    : hoveredId === t.id
                      ? 'rgba(255,255,255,0.03)'
                      : 'transparent',
                transition:
                  'background-color 220ms var(--ease-out-expo), border-color 220ms var(--ease-out-expo)',
              } as React.CSSProperties
            }
            onMouseEnter={() => setHoveredId(t.id)}
            onMouseLeave={() => setHoveredId(null)}
          >
            {renderCheckbox(t, false)}

            {editingId === t.id ? (
              <>
                <input
                  className="sleek-input"
                  autoFocus
                  aria-label="Edit task"
                  style={{
                    padding: compact ? '3px 6px' : '10px 12px',
                    fontSize: compact ? '12.5px' : '16px',
                    minHeight: compact ? undefined : '44px',
                    flex: 1,
                    minWidth: 0,
                  }}
                  value={editingText}
                  onChange={(e) => setEditingText(e.target.value)}
                  onBlur={() => commitEdit(t.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      commitEdit(t.id);
                    }
                    if (e.key === 'Escape') {
                      e.stopPropagation();
                      cancelEdit();
                    }
                  }}
                />
                <button
                  className="sleek-btn"
                  aria-label="Cancel edit"
                  title="Cancel"
                  onMouseDown={(e) => e.preventDefault()}
                  onTouchStart={(e) => e.preventDefault()}
                  onClick={cancelEdit}
                  style={{ minHeight: hit, padding: compact ? '4px 7px' : '10px 12px', fontSize: compact ? '11px' : '13px', flexShrink: 0 }}
                >
                  {compact ? <X size={13} /> : 'Cancel'}
                </button>
                <button
                  className="sleek-btn sleek-btn-primary"
                  aria-label="Save edit"
                  title="Save"
                  onMouseDown={(e) => e.preventDefault()}
                  onTouchStart={(e) => e.preventDefault()}
                  onClick={() => commitEdit(t.id)}
                  style={{ minHeight: hit, padding: compact ? '4px 7px' : '10px 12px', fontSize: compact ? '11px' : '13px', flexShrink: 0 }}
                >
                  {compact ? <Check size={13} /> : 'Done'}
                </button>
              </>
            ) : (
              <>
                <span
                  onDoubleClick={compact ? () => startEdit(t) : undefined}
                  onClick={!compact ? () => startEdit(t) : undefined}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === 'F2') {
                      e.preventDefault();
                      startEdit(t);
                    }
                  }}
                  tabIndex={0}
                  role="button"
                  aria-label={`Edit task: ${t.text}`}
                  title={compact ? 'Double-click to edit' : 'Tap to edit'}
                  style={{
                    flex: 1,
                    minWidth: 0,
                    fontSize: compact ? '12.5px' : '13.5px',
                    color: '#F4F4F5',
                    cursor: 'text',
                    lineHeight: 1.35,
                    wordBreak: 'break-word',
                  }}
                >
                  {renderTextWithTags(t.text)}
                </span>

                <button
                  onClick={() => onPin(t.id)}
                  title={t.pinned ? 'Unpin' : 'Pin to top'}
                  aria-label={t.pinned ? `Unpin task: ${t.text}` : `Pin task: ${t.text}`}
                  aria-pressed={Boolean(t.pinned)}
                  style={{ ...iconBtnStyle, color: t.pinned ? '#FB923C' : '#71717A' }}
                >
                  <Pin size={compact ? 13 : 16} />
                </button>

                <button
                  onClick={() => onDelete(t.id)}
                  title="Delete task"
                  aria-label={`Delete task: ${t.text}`}
                  style={{ ...iconBtnStyle, color: '#71717A' }}
                >
                  <X size={compact ? 13 : 16} />
                </button>
              </>
            )}
          </div>
        ))}

        {doneTodos.length > 0 && (
          <div style={{ marginTop: '4px' }}>
            <button
              onClick={() => setShowDone((v) => !v)}
              className="mono"
              aria-expanded={showDone}
              style={{
                background: 'none',
                border: 'none',
                color: '#71717A',
                fontSize: '10.5px',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                cursor: 'pointer',
                padding: '2px 8px',
                minHeight: compact ? '28px' : '44px',
                borderRadius: '6px',
              }}
            >
              {showDone ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
              Completed ({doneTodos.length})
            </button>

            {showDone && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '3px', marginTop: '4px' }}>
                {doneTodos.map((t, index) => (
                  <div
                    key={t.id}
                    className="stagger-item"
                    style={
                      {
                        ['--i' as string]: activeTodos.length + index,
                        display: 'flex',
                        alignItems: 'center',
                        gap: '2px',
                        padding: '2px',
                        opacity: 0.78,
                        transition:
                          'opacity 260ms var(--ease-out-expo), background-color 220ms var(--ease-out-expo), border-color 220ms var(--ease-out-expo)',
                      } as React.CSSProperties
                    }
                    onMouseEnter={() => setHoveredId(t.id)}
                    onMouseLeave={() => setHoveredId(null)}
                  >
                    {renderCheckbox(t, true)}
                    <span
                      style={{
                        flex: 1,
                        minWidth: 0,
                        fontSize: '12px',
                        color: '#71717A',
                        textDecoration: 'line-through',
                        textDecorationColor: 'rgba(113, 113, 122, 0.55)',
                        wordBreak: 'break-word',
                        transition: 'color 260ms var(--ease-out-expo)',
                      }}
                    >
                      {renderTextWithTags(t.text)}
                    </span>
                    <button
                      onClick={() => onDelete(t.id)}
                      title="Delete task"
                      aria-label={`Delete task: ${t.text}`}
                      style={{ ...iconBtnStyle, color: '#71717A' }}
                    >
                      <X size={compact ? 13 : 16} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};