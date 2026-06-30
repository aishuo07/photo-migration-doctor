import { useState, useRef, useCallback } from 'react';

export default function DropZone({ onFolderSelected }) {
  const [isDragOver, setIsDragOver] = useState(false);
  const dragCounter = useRef(0);

  const handleDragEnter = useCallback((e) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounter.current++;
    setIsDragOver(true);
  }, []);

  const handleDragLeave = useCallback((e) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounter.current--;
    if (dragCounter.current === 0) setIsDragOver(false);
  }, []);

  const handleDragOver = useCallback((e) => {
    e.preventDefault();
    e.stopPropagation();
  }, []);

  const handleDrop = useCallback((e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
    dragCounter.current = 0;

    const fileList = Array.from(e.dataTransfer?.files || []);
    if (fileList.length > 0) {
      // Find all zip files dropped
      const zips = fileList.filter(f => f.path && f.path.toLowerCase().endsWith('.zip'));
      if (zips.length > 0) {
        onFolderSelected(zips.map(f => f.path)); // Pass array of paths
        return;
      }
      // If no zips, pick the first directory or file path
      const firstPath = fileList[0].path;
      if (firstPath) {
        onFolderSelected(firstPath);
        return;
      }
    }

    // Check items fallback
    const items = e.dataTransfer?.items;
    if (items && items.length > 0) {
      const item = items[0];
      if (item.kind === 'file') {
        const file = item.getAsFile();
        if (file?.path) {
          onFolderSelected(file.path);
        }
      }
    }
  }, [onFolderSelected]);

  const handleBrowse = useCallback(async () => {
    const folderPath = await window.api?.selectFolder();
    if (folderPath) onFolderSelected(folderPath);
  }, [onFolderSelected]);

  const openTakeoutUrl = () => {
    if (window.api?.revealFolder) {
      window.api.revealFolder('https://takeout.google.com');
    }
  };

  return (
    <div className="flex flex-col items-center justify-center flex-1 px-8 py-6 overflow-y-auto hide-scrollbar animate-fade-in">
      
      {/* Drop Zone */}
      <div
        onDragEnter={handleDragEnter}
        onDragLeave={handleDragLeave}
        onDragOver={handleDragOver}
        onDrop={handleDrop}
        className="titlebar-no-drag relative w-full max-w-lg transition-all duration-300 ease-out"
        style={{
          cursor: 'pointer',
          borderRadius: 'var(--radius-xl)',
        }}
        onClick={handleBrowse}
      >
        {/* Outer glow on hover */}
        <div
          className="absolute inset-0 rounded-[20px] transition-opacity duration-300"
          style={{
            opacity: isDragOver ? 1 : 0,
            background: 'radial-gradient(ellipse at center, rgba(0,122,255,0.08) 0%, transparent 70%)',
          }}
        />

        <div
          className="relative flex flex-col items-center justify-center py-14 px-8 rounded-[20px] transition-all duration-300"
          style={{
            border: `2px dashed ${isDragOver ? 'rgba(0,122,255,0.5)' : 'var(--color-border-default)'}`,
            background: isDragOver ? 'rgba(0,122,255,0.04)' : 'var(--color-surface-card)',
            animation: isDragOver ? 'dropzone-border 1.5s ease-in-out infinite' : 'none',
          }}
        >
          {/* Icon */}
          <div
            className="flex items-center justify-center mb-5 transition-transform duration-300"
            style={{
              width: 64,
              height: 64,
              borderRadius: 'var(--radius-lg)',
              background: isDragOver ? 'rgba(0,122,255,0.12)' : 'rgba(255,255,255,0.04)',
              border: `1px solid ${isDragOver ? 'rgba(0,122,255,0.2)' : 'var(--color-border-subtle)'}`,
              transform: isDragOver ? 'scale(1.08)' : 'scale(1)',
            }}
          >
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none"
              stroke={isDragOver ? '#007AFF' : 'rgba(255,255,255,0.35)'}
              strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"
              className="transition-colors duration-300"
            >
              <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4" />
              <polyline points="7 10 12 15 17 10" />
              <line x1="12" y1="15" x2="12" y2="3" />
            </svg>
          </div>

          {/* Text */}
          <h2
            className="text-title-2 mb-1.5 transition-colors duration-300 font-semibold"
            style={{ color: isDragOver ? '#007AFF' : 'var(--color-text-primary)' }}
          >
            {isDragOver ? 'Drop to scan' : 'Drop your Photos here'}
          </h2>
          <p className="text-caption text-center mb-5" style={{ color: 'var(--color-text-secondary)', maxWidth: 360 }}>
            Drag your unzipped Google Takeout folder, or <strong>Google Takeout <code>.zip</code> files</strong> directly into this window.
          </p>

          {/* Browse button */}
          <button
            className="btn-secondary titlebar-no-drag py-2 text-caption font-medium"
            onClick={(e) => { e.stopPropagation(); handleBrowse(); }}
          >
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M22 19a2 2 0 01-2 2H4a2 2 0 01-2-2V5a2 2 0 012-2h5l2 3h9a2 2 0 012 2z" />
            </svg>
            Select Folder or Zip
          </button>
        </div>
      </div>

      {/* Onboarding Guide */}
      <div className="w-full max-w-lg mt-8 space-y-4 animate-slide-up" style={{ animationDelay: '100ms' }}>
        <div style={{ height: 1, background: 'var(--color-border-subtle)' }} />
        
        <div className="flex justify-between items-center titlebar-no-drag">
          <h3 className="text-caption font-semibold uppercase tracking-wider text-zinc-400">Quick Guide: Google Takeout Export</h3>
          <button
            onClick={openTakeoutUrl}
            className="text-caption font-semibold text-apple-blue flex items-center gap-1 cursor-pointer bg-none border-none outline-none"
          >
            Open Takeout Page ↗
          </button>
        </div>

        <div className="grid grid-cols-3 gap-3">
          {[
            { step: '1', title: 'Select Photos', desc: 'Go to takeout.google.com and tick only Google Photos.' },
            { step: '2', title: 'Choose 50GB', desc: 'Select 50GB size chunks to avoid multiple small files.' },
            { step: '3', title: 'Drop Zips', desc: 'Drag the downloaded .zip files straight into this app.' },
          ].map(s => (
            <div key={s.step} className="p-3.5 rounded-lg border border-white/5 space-y-1.5" style={{ background: 'rgba(255,255,255,0.01)' }}>
              <div className="flex items-center justify-between">
                <span className="w-5 h-5 rounded-full flex items-center justify-center text-xs font-semibold" style={{ background: 'rgba(0,122,255,0.1)', color: '#007AFF' }}>
                  {s.step}
                </span>
                <span className="text-xs text-zinc-600 font-mono">Step</span>
              </div>
              <h4 className="text-caption font-semibold text-zinc-300">{s.title}</h4>
              <p className="text-caption text-zinc-500 leading-snug" style={{ fontSize: '10.5px' }}>{s.desc}</p>
            </div>
          ))}
        </div>
      </div>

    </div>
  );
}
