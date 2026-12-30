import React from 'react';
import { X, Download, Upload, CalendarPlus, Cloud, RotateCcw } from 'lucide-react';

interface SettingsModalProps {
  syncUrl: string;
  syncKey: string;
  syncStatus: 'off' | 'syncing' | 'synced' | 'error';
  onChangeSyncUrl: (val: string) => void;
  onChangeSyncKey: (val: string) => void;
  onExportJSON: () => void;
  onImportJSON: () => void;
  onExportICS: () => void;
  onResetDefaults: () => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  syncUrl,
  syncKey,
  syncStatus,
  onChangeSyncUrl,
  onChangeSyncKey,
  onExportJSON,
  onImportJSON,
  onExportICS,
  onResetDefaults,
  onClose,
}) => {
  const statusColor =
    syncStatus === 'synced'
      ? '#34D399'
      : syncStatus === 'error'
      ? '#F87171'
      : syncStatus === 'syncing'
      ? '#38BDF8'
      : '#71717A';

  return (
    <div
      className="modal-backdrop modal-backdrop-in"
      style={{ zIndex: 70 }}
      onClick={onClose}
    >
      <div
        className="sleek-card modal-sheet modal-sheet-in"
        style={{
          maxWidth: '500px',
          background: 'rgba(12, 13, 16, 0.94)',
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
          <span className="serif" style={{ fontSize: '24px', color: '#F4F4F5' }}>
            Settings
          </span>
          <button className="sleek-btn" style={{ padding: '6px 8px' }} onClick={onClose} aria-label="Close settings">
            <X size={15} />
          </button>
        </div>

        <div style={{ padding: '22px', display: 'grid', gap: '22px' }}>
          {/* Cloud Sync Section */}
          <section style={{ display: 'grid', gap: '12px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span
                className="mono"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '7px',
                  fontSize: '11px',
                  color: '#A1A1AA',
                  letterSpacing: '0.08em',
                  textTransform: 'uppercase',
                }}
              >
                <Cloud size={13} color={statusColor} /> Cloud Sync
              </span>
              <span className="mono" style={{ fontSize: '11px', color: statusColor }}>
                {syncStatus.toUpperCase()}
              </span>
            </div>

            <div>
              <label className="mono" style={{ fontSize: '10.5px', color: '#71717A', display: 'block', marginBottom: '5px' }}>
                WORKER URL
              </label>
              <input
                className="sleek-input mono"
                placeholder="https://your-sync-worker.workers.dev"
                value={syncUrl}
                onChange={(e) => onChangeSyncUrl(e.target.value.trim())}
              />
            </div>

            <div>
              <label className="mono" style={{ fontSize: '10.5px', color: '#71717A', display: 'block', marginBottom: '5px' }}>
                SECRET SYNC KEY
              </label>
              <input
                className="sleek-input mono"
                placeholder="e.g. my-secret-sync-key"
                value={syncKey}
                onChange={(e) => onChangeSyncKey(e.target.value.trim())}
              />
            </div>
          </section>

          <div style={{ height: '1px', background: 'var(--hairline)' }} />

          {/* Data & Backups Section */}
          <section style={{ display: 'grid', gap: '10px' }}>
            <span
              className="mono"
              style={{
                fontSize: '11px',
                color: '#A1A1AA',
                letterSpacing: '0.08em',
                textTransform: 'uppercase',
              }}
            >
              Data & Calendar
            </span>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
              <button
                className="sleek-btn"
                onClick={onExportJSON}
                style={{
                  justifyContent: 'flex-start',
                  boxShadow: 'var(--specular)',
                  transition:
                    'background-color 0.24s var(--ease-out-expo), border-color 0.24s var(--ease-out-expo), color 0.24s var(--ease-out-expo), transform 0.22s var(--ease-spring), box-shadow 0.24s var(--ease-out-expo)',
                }}
              >
                <Download size={14} /> Export JSON
              </button>
              <button
                className="sleek-btn"
                onClick={onImportJSON}
                style={{
                  justifyContent: 'flex-start',
                  boxShadow: 'var(--specular)',
                  transition:
                    'background-color 0.24s var(--ease-out-expo), border-color 0.24s var(--ease-out-expo), color 0.24s var(--ease-out-expo), transform 0.22s var(--ease-spring), box-shadow 0.24s var(--ease-out-expo)',
                }}
              >
                <Upload size={14} /> Import JSON
              </button>
              <button
                className="sleek-btn"
                onClick={onExportICS}
                style={{
                  justifyContent: 'flex-start',
                  boxShadow: 'var(--specular)',
                  transition:
                    'background-color 0.24s var(--ease-out-expo), border-color 0.24s var(--ease-out-expo), color 0.24s var(--ease-out-expo), transform 0.22s var(--ease-spring), box-shadow 0.24s var(--ease-out-expo)',
                }}
              >
                <CalendarPlus size={14} /> Export .ics
              </button>
              <button
                className="sleek-btn sleek-btn-danger"
                onClick={() => {
                  if (window.confirm('Reset all exams to the default schedule?')) {
                    onResetDefaults();
                  }
                }}
                style={{
                  justifyContent: 'flex-start',
                  boxShadow: 'var(--specular)',
                  transition:
                    'background-color 0.24s var(--ease-out-expo), border-color 0.24s var(--ease-out-expo), color 0.24s var(--ease-out-expo), transform 0.22s var(--ease-spring), box-shadow 0.24s var(--ease-out-expo)',
                }}
              >
                <RotateCcw size={14} /> Reset Defaults
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
