export default function TrustBanner({ variant = 'default' }) {
  if (variant === 'compact') {
    return (
      <div className="flex items-center gap-2 px-3 py-1.5">
        <div className="w-1.5 h-1.5 rounded-full bg-apple-green animate-pulse-soft" />
        <span className="text-caption" style={{ color: 'var(--color-text-tertiary)' }}>
          Read-only scan · Your originals are untouched
        </span>
      </div>
    );
  }

  return (
    <div
      className="flex items-center gap-3 px-4 py-3 rounded-lg"
      style={{
        background: 'rgba(48, 209, 88, 0.06)',
        border: '1px solid rgba(48, 209, 88, 0.12)',
      }}
    >
      <div className="flex items-center justify-center w-7 h-7 rounded-full flex-shrink-0"
        style={{ background: 'rgba(48, 209, 88, 0.12)' }}>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#30D158" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
        </svg>
      </div>
      <div>
        <p className="text-callout font-medium" style={{ color: '#30D158' }}>
          Your files are safe
        </p>
        <p className="text-caption" style={{ color: 'var(--color-text-tertiary)' }}>
          We only read your files. Nothing is modified, uploaded, or deleted. Ever.
        </p>
      </div>
    </div>
  );
}
