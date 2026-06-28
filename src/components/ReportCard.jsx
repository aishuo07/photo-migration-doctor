export default function ReportCard({
  icon,
  label,
  value,
  sublabel,
  status = 'neutral', // 'success' | 'warning' | 'error' | 'neutral' | 'info'
  onClick,
  expandable = false,
  delay = 0,
}) {
  const statusColors = {
    success: { bg: 'rgba(48, 209, 88, 0.08)', border: 'rgba(48, 209, 88, 0.15)', accent: '#30D158' },
    warning: { bg: 'rgba(255, 159, 10, 0.08)', border: 'rgba(255, 159, 10, 0.15)', accent: '#FF9F0A' },
    error: { bg: 'rgba(255, 69, 58, 0.08)', border: 'rgba(255, 69, 58, 0.15)', accent: '#FF453A' },
    info: { bg: 'rgba(100, 210, 255, 0.08)', border: 'rgba(100, 210, 255, 0.15)', accent: '#64D2FF' },
    neutral: { bg: 'var(--color-surface-card)', border: 'var(--color-border-subtle)', accent: 'var(--color-text-secondary)' },
  };

  const colors = statusColors[status] || statusColors.neutral;

  return (
    <div
      onClick={expandable ? onClick : undefined}
      className="relative rounded-xl p-4 transition-all duration-200"
      style={{
        background: colors.bg,
        border: `1px solid ${colors.border}`,
        cursor: expandable ? 'pointer' : 'default',
        animationDelay: `${delay}ms`,
      }}
      onMouseEnter={(e) => {
        if (expandable) {
          e.currentTarget.style.background = status === 'neutral' ? 'var(--color-surface-card-hover)' : colors.bg;
          e.currentTarget.style.borderColor = colors.accent;
          e.currentTarget.style.transform = 'translateY(-1px)';
        }
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.background = colors.bg;
        e.currentTarget.style.borderColor = colors.border;
        e.currentTarget.style.transform = 'translateY(0)';
      }}
    >
      <div className="flex items-start justify-between">
        <div className="flex items-start gap-3">
          {/* Icon */}
          <div
            className="flex items-center justify-center flex-shrink-0 mt-0.5"
            style={{
              width: 32,
              height: 32,
              borderRadius: 'var(--radius-sm)',
              background: status === 'neutral' ? 'rgba(255,255,255,0.04)' : `${colors.accent}15`,
            }}
          >
            <span className="text-base">{icon}</span>
          </div>

          {/* Content */}
          <div>
            <p className="text-caption mb-0.5" style={{ color: 'var(--color-text-tertiary)' }}>
              {label}
            </p>
            <p className="text-title-3" style={{ color: 'var(--color-text-primary)' }}>
              {value}
            </p>
            {sublabel && (
              <p className="text-caption mt-0.5" style={{ color: colors.accent }}>
                {sublabel}
              </p>
            )}
          </div>
        </div>

        {/* Expand indicator */}
        {expandable && (
          <svg
            width="14" height="14" viewBox="0 0 24 24" fill="none"
            stroke="var(--color-text-quaternary)" strokeWidth="2"
            strokeLinecap="round" strokeLinejoin="round"
            className="mt-2 flex-shrink-0"
          >
            <polyline points="9 18 15 12 9 6" />
          </svg>
        )}
      </div>
    </div>
  );
}
