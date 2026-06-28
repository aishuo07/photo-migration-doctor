import { formatNumber } from '../utils/formatters';

const phaseLabels = {
  preparing: 'Analyzing libraries…',
  copying: 'Injecting metadata & copying files…',
  done: 'Finalizing export…',
};

export default function RepairProgress({ progress, onCancel }) {
  const { phase = 'preparing', current = 0, total = 0, message = '' } = progress || {};
  const percentage = total > 0 ? Math.round((current / total) * 100) : 0;
  const isIndeterminate = total === 0 || phase === 'preparing';

  return (
    <div className="flex flex-col items-center justify-center flex-1 px-8 animate-fade-in">
      <div className="w-full max-w-md">
        
        {/* Phase Icon */}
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
            <span className="text-2xl animate-pulse-soft">🛠️</span>
          </div>
          <h2 className="text-title-2 mb-1" style={{ color: 'var(--color-text-primary)' }}>
            {phaseLabels[phase] || 'Repairing Library…'}
          </h2>
          <p className="text-body text-center" style={{ color: 'var(--color-text-tertiary)', minHeight: '20px' }}>
            {message || 'Injecting timestamps and location metadata'}
          </p>
        </div>

        {/* Progress Bar */}
        <div className="mb-3">
          <div className="progress-track">
            {isIndeterminate ? (
              <div className="progress-indeterminate" />
            ) : (
              <div className="progress-fill" style={{ width: `${percentage}%` }} />
            )}
          </div>
        </div>

        {/* Stats */}
        <div className="flex items-center justify-between mb-8">
          <span className="text-caption" style={{ color: 'var(--color-text-tertiary)' }}>
            {isIndeterminate ? 'Reading file table…' : `${formatNumber(current)} / ${formatNumber(total)} files`}
          </span>
          {!isIndeterminate && (
            <span className="text-caption font-medium" style={{ color: 'var(--color-apple-blue)' }}>
              {percentage}%
            </span>
          )}
        </div>

        {/* Cancel */}
        <div className="flex justify-center">
          <button
            onClick={onCancel}
            className="btn-secondary"
            style={{ color: 'var(--color-text-secondary)' }}
          >
            Stop Migration
          </button>
        </div>

      </div>
    </div>
  );
}
