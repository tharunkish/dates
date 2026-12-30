import React, { useState } from 'react';
import { X, Save } from 'lucide-react';
import type { ChapterItem, ExamCategory, ExamEntry } from '../types';
import { CATEGORY_META, parseNaturalExamInput } from '../utils/examUtils';

interface ExamFormModalProps {
  initial?: ExamEntry | null;
  onClose: () => void;
  onSave: (entry: ExamEntry) => void;
}

const CATEGORIES: ExamCategory[] = ['MOCK', 'KCET', 'PREBOARD', 'JEE', 'BOARD', 'DEADLINE'];

function chaptersToText(items: ChapterItem[]): string {
  return items.map((i) => i.name).join('\n');
}

function textToChapters(text: string, existing: ChapterItem[] = []): ChapterItem[] {
  const existingMap = new Map(existing.map((c) => [c.name.toLowerCase(), c]));
  return text
    .split(/\n|,/)
    .map((s) => s.trim())
    .filter(Boolean)
    .map((name, idx) => {
      const prev = existingMap.get(name.toLowerCase());
      return (
        prev ?? {
          id: `${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
          name,
          done: false,
        }
      );
    });
}

const labelStyle: React.CSSProperties = {
  fontSize: '10.5px',
  color: '#71717A',
  letterSpacing: '0.08em',
  textTransform: 'uppercase',
  display: 'block',
  marginBottom: '6px',
};

export const ExamFormModal: React.FC<ExamFormModalProps> = ({ initial, onClose, onSave }) => {
  const [title, setTitle] = useState(initial?.title ?? '');
  const [category, setCategory] = useState<ExamCategory>(initial?.category ?? 'MOCK');
  const [date, setDate] = useState(() => {
    if (initial?.date) return initial.date;
    const d = new Date();
    if (d.getHours() >= 15) d.setDate(d.getDate() + 1);
    return d.toISOString().slice(0, 10);
  });
  const [time, setTime] = useState(initial?.time ?? '09:00');
  const [venue, setVenue] = useState(initial?.venue ?? '');
  const [targetScore, setTargetScore] = useState(initial?.targetScore ?? '');
  const [notes, setNotes] = useState(initial?.notes ?? '');

  const [phyText, setPhyText] = useState(chaptersToText(initial?.portions.physics ?? []));
  const [chemText, setChemText] = useState(chaptersToText(initial?.portions.chemistry ?? []));
  const [mathText, setMathText] = useState(chaptersToText(initial?.portions.maths ?? []));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !date) return;

    const entry: ExamEntry = {
      id: initial?.id || `exam-${Date.now().toString(36)}`,
      title: title.trim(),
      category,
      date,
      time: time.trim() || undefined,
      venue: venue.trim() || undefined,
      targetScore: targetScore.trim() || undefined,
      notes: notes.trim() || undefined,
      // Fields this form does not edit must survive a save
      ...(initial?.result ? { result: initial.result } : {}),
      portions: {
        physics: textToChapters(phyText, initial?.portions.physics),
        chemistry: textToChapters(chemText, initial?.portions.chemistry),
        maths: textToChapters(mathText, initial?.portions.maths),
        ...(initial?.portions.cs ? { cs: initial.portions.cs } : {}),
        ...(initial?.portions.english ? { english: initial.portions.english } : {}),
      },
    };
    onSave(entry);
  };

  return (
    <div
      className="modal-backdrop modal-backdrop-in"
      style={{ zIndex: 60 }}
      onClick={onClose}
    >
      <div
        className="sleek-card modal-sheet modal-sheet-in"
        style={{
          maxWidth: '720px',
          background: 'rgba(12, 13, 16, 0.92)',
          border: '1px solid var(--hairline-strong)',
          boxShadow: 'var(--specular), var(--shadow-modal)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '16px 22px',
            borderBottom: '1px solid var(--hairline)',
          }}
        >
          <span className="serif" style={{ fontSize: '22px', color: '#F4F4F5' }}>
            {initial?.id ? 'Edit Entry' : 'New Entry'}
          </span>
          <button className="sleek-btn" style={{ padding: '6px 8px' }} onClick={onClose} type="button">
            <X size={15} />
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ padding: '22px', display: 'grid', gap: '18px' }}>
          {/* Natural-Language Quick Parse (New Entry only) */}
          {!initial?.id && (
            <div>
              <label className="mono" style={labelStyle}>
                Quick Parse
              </label>
              <input
                className="sleek-input"
                placeholder="e.g. Allen FST 5 next sunday 9am #mock"
                onChange={(e) => {
                  const parsed = parseNaturalExamInput(e.target.value);
                  if (parsed.title !== undefined) setTitle(parsed.title);
                  if (parsed.date) setDate(parsed.date);
                  if (parsed.time) setTime(parsed.time);
                  if (parsed.category) setCategory(parsed.category);
                }}
              />
            </div>
          )}

          {/* Category Pill Selector */}
          <div>
            <label className="mono" style={labelStyle}>
              Category
            </label>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
              {CATEGORIES.map((c) => {
                const meta = CATEGORY_META[c];
                const active = category === c;
                return (
                  <button
                    key={c}
                    type="button"
                    className={active ? 'stage-pop' : undefined}
                    onClick={() => setCategory(c)}
                    style={{
                      padding: '6px 12px',
                      borderRadius: '7px',
                      fontSize: '12px',
                      fontWeight: 600,
                      cursor: 'pointer',
                      border: `1px solid ${active ? meta.color : 'var(--hairline)'}`,
                      background: active ? meta.bg : 'rgba(255,255,255,0.03)',
                      color: active ? meta.color : '#A1A1AA',
                      boxShadow: active ? 'var(--specular)' : undefined,
                      transition:
                        'background-color 0.24s var(--ease-out-expo), border-color 0.24s var(--ease-out-expo), color 0.24s var(--ease-out-expo), transform 0.22s var(--ease-spring), box-shadow 0.24s var(--ease-out-expo)',
                    }}
                  >
                    {meta.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Title */}
          <div>
            <label className="mono" style={labelStyle}>
              Title *
            </label>
            <input
              className="sleek-input"
              required
              autoFocus
              placeholder="e.g. Allen FST-05 / Preboard Physics / JEE Main Session 2"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>

          {/* Date & Time */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
            <div>
              <label className="mono" style={labelStyle}>
                Date *
              </label>
              <input
                type="date"
                className="sleek-input mono"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </div>
            <div>
              <label className="mono" style={labelStyle}>
                Time
              </label>
              <input
                type="time"
                className="sleek-input mono"
                value={time}
                onChange={(e) => setTime(e.target.value)}
              />
            </div>
          </div>

          {/* Venue & Target */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
            <div>
              <label className="mono" style={labelStyle}>
                Venue / Shift
              </label>
              <input
                className="sleek-input"
                placeholder="e.g. 15:00 - 18:00 · Bangalore Paper"
                value={venue}
                onChange={(e) => setVenue(e.target.value)}
              />
            </div>
            <div>
              <label className="mono" style={labelStyle}>
                Target Score
              </label>
              <input
                className="sleek-input"
                placeholder="e.g. 220 / 300 or 99.5%ile"
                value={targetScore}
                onChange={(e) => setTargetScore(e.target.value)}
              />
            </div>
          </div>

          {/* Notes */}
          <div>
            <label className="mono" style={labelStyle}>
              Notes
            </label>
            <input
              className="sleek-input"
              placeholder="Reminders, admit card links, or exam strategy..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>

          {/* Portions (hidden for Deadlines) */}
          {category !== 'DEADLINE' && (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '12px' }}>
            <div>
              <label className="mono" style={{ ...labelStyle, color: '#38BDF8' }}>
                Physics (1/line)
              </label>
              <textarea
                className="sleek-textarea"
                rows={4}
                style={{ whiteSpace: 'pre', overflowX: 'auto' }}
                placeholder="Electrostatics&#10;Current Electricity"
                value={phyText}
                onChange={(e) => setPhyText(e.target.value)}
              />
            </div>
            <div>
              <label className="mono" style={{ ...labelStyle, color: '#34D399' }}>
                Chemistry (1/line)
              </label>
              <textarea
                className="sleek-textarea"
                rows={4}
                style={{ whiteSpace: 'pre', overflowX: 'auto' }}
                placeholder="Electrochemistry&#10;Coordination"
                value={chemText}
                onChange={(e) => setChemText(e.target.value)}
              />
            </div>
            <div>
              <label className="mono" style={{ ...labelStyle, color: '#FB923C' }}>
                Maths (1/line)
              </label>
              <textarea
                className="sleek-textarea"
                rows={4}
                style={{ whiteSpace: 'pre', overflowX: 'auto' }}
                placeholder="Definite Integration&#10;Vectors & 3D"
                value={mathText}
                onChange={(e) => setMathText(e.target.value)}
              />
            </div>
          </div>
          )}

          <div
            style={{
              display: 'flex',
              justifyContent: 'flex-end',
              gap: '10px',
              paddingTop: '8px',
              borderTop: '1px solid var(--hairline)',
            }}
          >
            <button type="button" className="sleek-btn" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="sleek-btn sleek-btn-primary">
              <Save size={14} /> {initial?.id ? 'Update Entry' : 'Save Entry'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
