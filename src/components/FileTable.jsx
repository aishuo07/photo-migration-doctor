import { useState } from 'react';
import { truncatePath } from '../utils/formatters';

export default function FileTable({ title, files = [], type = 'simple', maxInitial = 10 }) {
  const [expanded, setExpanded] = useState(false);
  const displayFiles = expanded ? files : files.slice(0, maxInitial);
  const hasMore = files.length > maxInitial;

  if (files.length === 0) return null;

  return (
    <div
      className="rounded-xl overflow-hidden animate-fade-in"
      style={{
        background: 'var(--color-surface-card)',
        border: '1px solid var(--color-border-subtle)',
      }}
    >
      {/* Header */}
      <div
        className="flex items-center justify-between px-4 py-3"
        style={{ borderBottom: '1px solid var(--color-border-subtle)' }}
      >
        <h3 className="text-headline" style={{ color: 'var(--color-text-primary)' }}>
          {title}
        </h3>
        <span
          className="text-caption px-2 py-0.5 rounded-full"
          style={{
            background: 'rgba(255,255,255,0.06)',
            color: 'var(--color-text-secondary)',
          }}
        >
          {files.length} {files.length === 1 ? 'file' : 'files'}
        </span>
      </div>

      {/* File list */}
      <div className="max-h-80 overflow-y-auto">
        {displayFiles.map((file, i) => (
          <div
            key={i}
            className="flex items-center justify-between px-4 py-2.5 transition-colors duration-100"
            style={{
              borderBottom: i < displayFiles.length - 1 ? '1px solid var(--color-border-subtle)' : 'none',
            }}
            onMouseEnter={(e) => e.currentTarget.style.background = 'var(--color-surface-card-hover)'}
            onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
          >
            {type === 'simple' ? (
              <span className="text-mono selectable truncate" style={{ color: 'var(--color-text-secondary)' }}>
                {truncatePath(file, 65)}
              </span>
            ) : type === 'conflict' ? (
              <div className="flex-1 min-w-0">
                <span className="text-mono selectable block truncate text-xs" style={{ color: 'var(--color-text-secondary)' }}>
                  {truncatePath(file.file, 65)}
                </span>
                <div className="flex gap-4 mt-1">
                  <span className="text-caption" style={{ color: 'var(--color-apple-blue)' }}>
                    EXIF: {file.exifDate || '—'}
                  </span>
                  <span className="text-caption" style={{ color: 'var(--color-apple-orange)' }}>
                    JSON: {file.jsonDate || '—'}
                  </span>
                </div>
              </div>
            ) : type === 'duplicate' ? (
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <span
                    className="text-caption px-1.5 py-0.5 rounded"
                    style={{ background: 'rgba(0,122,255,0.1)', color: 'var(--color-apple-blue)' }}
                  >
                    {file.files?.length || 0} copies
                  </span>
                </div>
                {file.files?.map((f, j) => (
                  <p key={j} className="text-mono text-xs truncate selectable" style={{ color: 'var(--color-text-tertiary)' }}>
                    {truncatePath(f, 60)}
                  </p>
                ))}
              </div>
            ) : null}
          </div>
        ))}
      </div>

      {/* Show more */}
      {hasMore && (
        <div
          className="px-4 py-2.5 text-center"
          style={{ borderTop: '1px solid var(--color-border-subtle)' }}
        >
          <button
            onClick={() => setExpanded(!expanded)}
            className="text-caption font-medium"
            style={{ color: 'var(--color-apple-blue)', cursor: 'pointer', background: 'none', border: 'none' }}
          >
            {expanded ? 'Show less' : `Show ${files.length - maxInitial} more`}
          </button>
        </div>
      )}
    </div>
  );
}
