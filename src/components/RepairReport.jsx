import { useState } from 'react';
import { formatNumber, formatDuration } from '../utils/formatters';

export default function RepairReport({ report, onDone }) {
  const { copiedCount, failedCount, failures = [], durationMs, destinationPath } = report;
  const [showFailures, setShowFailures] = useState(false);

  const handleReveal = () => {
    if (window.api?.revealFolder) {
      window.api.revealFolder(destinationPath);
    }
  };

  return (
    <div className="flex flex-col items-center justify-center flex-1 px-8 animate-fade-in">
      <div className="w-full max-w-md text-center">
        
        {/* Success Icon */}
        <div className="flex flex-col items-center mb-8">
          <div
            className="flex items-center justify-center mb-4"
            style={{
              width: 72,
              height: 72,
              borderRadius: 'var(--radius-xl)',
              background: failedCount > 0 ? 'rgba(255, 159, 10, 0.08)' : 'rgba(48, 209, 88, 0.08)',
              border: `1px solid ${failedCount > 0 ? 'rgba(255, 159, 10, 0.15)' : 'rgba(48, 209, 88, 0.15)'}`,
            }}
          >
            <span className="text-3xl">{failedCount > 0 ? '⚠️' : '🎉'}</span>
          </div>
          <h2 className="text-large-title font-medium tracking-tight mb-2" style={{ color: 'var(--color-text-primary)' }}>
            {failedCount > 0 ? 'Export Completed with Alerts' : 'Migration Complete'}
          </h2>
          <p className="text-body" style={{ color: 'var(--color-text-secondary)' }}>
            {failedCount > 0 ? 'Repaired library saved, but some files could not be processed.' : 'Your repaired library has been safely exported.'}
          </p>
        </div>

        {/* Diagnostic Stats */}
        <div
          className="rounded-xl p-5 mb-8 text-left space-y-3.5"
          style={{
            background: 'var(--color-surface-card)',
            border: '1px solid var(--color-border-subtle)',
          }}
        >
          <div className="flex justify-between items-center">
            <span className="text-caption" style={{ color: 'var(--color-text-secondary)' }}>Repaired & Copied</span>
            <span className="text-body font-mono font-medium">{formatNumber(copiedCount)} files</span>
          </div>
          
          {failedCount > 0 && (
            <div className="space-y-2">
              <div className="flex justify-between items-center">
                <span className="text-caption font-semibold" style={{ color: 'var(--color-apple-red)' }}>Failed files</span>
                <div className="flex items-center gap-2">
                  <span className="text-body font-mono font-medium text-apple-red">{formatNumber(failedCount)} files</span>
                  <button
                    onClick={() => setShowFailures(!showFailures)}
                    className="text-caption font-semibold text-apple-blue cursor-pointer bg-none border-none outline-none"
                  >
                    {showFailures ? 'Hide' : 'Reveal details →'}
                  </button>
                </div>
              </div>

              {showFailures && (
                <div className="max-h-44 overflow-y-auto space-y-2 bg-white/[0.02] border border-white/5 rounded-lg p-3">
                  {failures.map((f, i) => (
                    <div key={i} className="text-caption font-mono border-b border-white/5 last:border-0 pb-1.5 last:pb-0 text-left">
                      <p className="text-zinc-300 truncate font-semibold" style={{ fontSize: '11px' }} title={f.file}>
                        {f.file.split('/').pop()}
                      </p>
                      <p className="text-zinc-500 text-xs mt-0.5" style={{ fontSize: '10px' }}>
                        {f.error?.includes('looks more like a TXT') ? 'Not a valid image/video file format (corrupt binary)' : f.error}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="flex justify-between items-center">
            <span className="text-caption" style={{ color: 'var(--color-text-secondary)' }}>Processing duration</span>
            <span className="text-body font-mono font-medium">{formatDuration(durationMs)}</span>
          </div>

          <div style={{ height: 1, background: 'var(--color-border-subtle)' }} />

          <div className="space-y-1">
            <p className="text-caption font-semibold" style={{ color: 'var(--color-text-secondary)' }}>Export Destination</p>
            <p className="text-caption font-mono break-all text-zinc-500 selectable">{destinationPath}</p>
          </div>
        </div>

        {/* Buttons */}
        <div className="flex items-center justify-center gap-3">
          <button onClick={handleReveal} className="btn-primary">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 01-2-2V5a2 2 0 012-2h5l2 3h9a2 2 0 012 2z" />
            </svg>
            Reveal in Finder
          </button>
          <button onClick={onDone} className="btn-secondary">
            Done
          </button>
        </div>

      </div>
    </div>
  );
}
