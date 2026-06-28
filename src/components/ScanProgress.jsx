import { formatNumber } from '../utils/formatters';

const phaseLabels = {
  unzipping: 'Extracting archive',
  walking: 'Discovering files',
  matching: 'Matching metadata',
  reading: 'Reading EXIF data',
  hashing: 'Detecting duplicates',
  pairing: 'Finding Live Photos',
  albums: 'Detecting albums',
  finalizing: 'Building report',
};

const phaseIcons = {
  unzipping: '📦',
  walking: '📂',
  matching: '🔗',
  reading: '📷',
  hashing: '🔍',
  pairing: '📱',
  albums: '🗂',
  finalizing: '✨',
};

export default function ScanProgress({ progress, onCancel }) {
  const { phase = 'walking', current = 0, total = 0, message = '' } = progress || {};
  const percentage = total > 0 ? Math.round((current / total) * 100) : 0;
  const isIndeterminate = total === 0;

  return (
    <div className="flex flex-col items-center justify-center flex-1 px-8 animate-fade-in">
      <div className="w-full max-w-md">
        
        {/* Phase icon + label */}
        <div className="flex flex-col items-center mb-8">
          <div
            className="flex items-center justify-center mb-4"
            style={{
              width: 64,
              height: 64,
              borderRadius: 'var(--radius-lg)',
              background: 'rgba(0, 122, 255, 0.08)',
              border: '1px solid rgba(0, 122, 255, 0.12)',
            }}
          >
            <span className="text-2xl animate-pulse-soft">
              {phaseIcons[phase] || '⏳'}
            </span>
          </div>
          <h2 className="text-title-2 mb-1" style={{ color: 'var(--color-text-primary)' }}>
            {phaseLabels[phase] || 'Scanning...'}
          </h2>
          <p className="text-body" style={{ color: 'var(--color-text-tertiary)' }}>
            {message || `${formatNumber(current)} files processed`}
          </p>
        </div>

        {/* Progress bar */}
        <div className="mb-3">
          <div className="progress-track">
            {isIndeterminate ? (
              <div className="progress-indeterminate" />
            ) : (
              <div className="progress-fill" style={{ width: `${percentage}%` }} />
            )}
          </div>
        </div>

        {/* Progress stats */}
        <div className="flex items-center justify-between mb-8">
          <span className="text-caption" style={{ color: 'var(--color-text-tertiary)' }}>
            {isIndeterminate ? 'Scanning...' : `${formatNumber(current)} / ${formatNumber(total)}`}
          </span>
          {!isIndeterminate && (
            <span className="text-caption font-medium" style={{ color: 'var(--color-apple-blue)' }}>
              {percentage}%
            </span>
          )}
        </div>

        {/* Cancel button */}
        <div className="flex justify-center">
          <button
            onClick={onCancel}
            className="btn-secondary"
            style={{ color: 'var(--color-text-secondary)' }}
          >
            Cancel Scan
          </button>
        </div>
      </div>
    </div>
  );
}
