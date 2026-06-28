import { useState, useEffect } from 'react';
import FileTable from './FileTable';
import { formatNumber, formatBytes, formatDuration, formatPercentage } from '../utils/formatters';

export default function ScanReport({ result, folderPath, onScanAnother, onStartRepair }) {
  const [activeDetail, setActiveDetail] = useState(null);
  const [profile, setProfile] = useState('clean');
  const [destination, setDestination] = useState(folderPath + '-repaired');
  const [animate, setAnimate] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setAnimate(true), 150);
    return () => clearTimeout(t);
  }, []);

  const { summary, metadata, duplicates, livePhotos, albums, files, scanDuration } = result;

  const totalMedia = summary.totalPhotos + summary.totalVideos;
  const matchRate = totalMedia > 0 ? (metadata.matchedSidecars / totalMedia) * 100 : 100;
  const issueCount = metadata.missingDates + metadata.missingLocation + metadata.dateConflicts + metadata.unmatchedSidecars;

  const detailViews = {
    missingDates: { title: 'Missing Dates', files: files.missingDates, type: 'simple' },
    missingLocation: { title: 'Missing Location', files: files.missingLocation, type: 'simple' },
    unmatchedSidecars: { title: 'Orphaned JSON Files', files: files.unmatchedSidecars, type: 'simple' },
    unmatchedMedia: { title: 'Media without JSON Sidecar', files: files.unmatchedMedia, type: 'simple' },
    dateConflicts: { title: 'Date Mismatches (EXIF ≠ JSON)', files: files.dateConflicts, type: 'conflict' },
    duplicates: { title: 'Duplicate File Groups', files: duplicates.groups, type: 'duplicate' },
    orphanedMotion: { title: 'Orphaned Motion Files', files: files.orphanedMotion, type: 'simple' },
  };

  const handleTileClick = (key) => {
    if (detailViews[key] && detailViews[key].files.length > 0) {
      setActiveDetail(key);
    }
  };

  const handleBrowseDest = async () => {
    const path = await window.api?.selectFolder();
    if (path) setDestination(path);
  };

  // Compute storage bar percentages
  const photoPct = totalMedia > 0 ? (summary.totalPhotos / (totalMedia + summary.totalJsonSidecars)) * 100 : 0;
  const videoPct = totalMedia > 0 ? (summary.totalVideos / (totalMedia + summary.totalJsonSidecars)) * 100 : 0;
  const jsonPct = totalMedia > 0 ? (summary.totalJsonSidecars / (totalMedia + summary.totalJsonSidecars)) * 100 : 0;

  if (activeDetail && detailViews[activeDetail]) {
    const detail = detailViews[activeDetail];
    return (
      <div className="flex flex-col flex-1 overflow-hidden animate-fade-in">
        {/* Detail header */}
        <div
          className="flex items-center gap-3 px-8 py-5 titlebar-no-drag"
          style={{ borderBottom: '1px solid var(--color-border-subtle)' }}
        >
          <button
            onClick={() => setActiveDetail(null)}
            className="flex items-center justify-center w-7 h-7 rounded-md transition-colors duration-150 titlebar-no-drag"
            style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid var(--color-border-subtle)', cursor: 'pointer' }}
            onMouseEnter={(e) => e.currentTarget.style.background = 'rgba(255,255,255,0.06)'}
            onMouseLeave={(e) => e.currentTarget.style.background = 'rgba(255,255,255,0.03)'}
          >
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="var(--color-text-secondary)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="15 18 9 12 15 6" />
            </svg>
          </button>
          <h2 className="text-title-3 font-medium" style={{ color: 'var(--color-text-primary)' }}>{detail.title}</h2>
        </div>

        {/* Detail content */}
        <div className="flex-1 overflow-y-auto p-8">
          <div className="max-w-3xl mx-auto">
            <FileTable title={detail.title} files={detail.files} type={detail.type} maxInitial={100} />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col flex-1 overflow-hidden animate-fade-in">
      
      {/* Top Header */}
      <div className="px-8 pt-8 pb-3 flex items-start justify-between flex-shrink-0 titlebar-no-drag">
        <div>
          <p className="text-caption font-mono uppercase tracking-wider mb-0.5" style={{ color: 'var(--color-text-tertiary)' }}>
            Migration Diagnostics
          </p>
          <h1 className="text-large-title font-medium tracking-tight mb-0.5 bg-gradient-to-r from-white to-zinc-400 bg-clip-text text-transparent">
            Library Analysis Complete
          </h1>
          <p className="text-caption truncate max-w-lg" style={{ color: 'var(--color-text-secondary)' }}>
            {folderPath}
          </p>
        </div>
        
        <button onClick={onScanAnother} className="btn-secondary">
          Scan Another
        </button>
      </div>

      {/* Main Container */}
      <div className="flex-1 overflow-y-auto px-8 pb-8 hide-scrollbar">
        <div className="max-w-3xl mx-auto space-y-8 mt-4">
          
          {/* Visual Storage Bar Section */}
          <div className="space-y-3">
            <div className="flex items-end justify-between">
              <span className="text-caption font-semibold" style={{ color: 'var(--color-text-secondary)' }}>File Allocation Breakdown</span>
              <span className="text-caption" style={{ color: 'var(--color-text-tertiary)' }}>
                {formatNumber(totalMedia + summary.totalJsonSidecars)} files · {formatBytes(summary.totalSizeBytes)}
              </span>
            </div>
            
            {/* Visual Bar */}
            <div className="h-3 w-full bg-white/[0.04] rounded-full overflow-hidden flex p-0.5 border border-white/5">
              <div 
                className="h-full rounded-full transition-all duration-[800ms] cubic-bezier(0.16, 1, 0.3, 1) bg-gradient-to-r from-violet-500 to-indigo-500 shadow-[0_0_12px_rgba(139,92,246,0.2)]" 
                style={{ width: `${animate ? photoPct : 0}%` }}
                title={`Photos: ${summary.totalPhotos}`}
              />
              <div 
                className="h-full rounded-full transition-all duration-[800ms] cubic-bezier(0.16, 1, 0.3, 1) bg-gradient-to-r from-blue-400 to-teal-400 shadow-[0_0_12px_rgba(56,189,248,0.2)]" 
                style={{ width: `${animate ? videoPct : 0}%` }}
                title={`Videos: ${summary.totalVideos}`}
              />
              <div 
                className="h-full rounded-full transition-all duration-[800ms] cubic-bezier(0.16, 1, 0.3, 1) bg-zinc-600" 
                style={{ width: `${animate ? jsonPct : 0}%` }}
                title={`JSON Sidecars: ${summary.totalJsonSidecars}`}
              />
            </div>

            {/* Custom Legend */}
            <div className="flex items-center gap-5 pt-1">
              <div className="flex items-center gap-1.5">
                <div className="w-2 h-2 rounded-full bg-indigo-500" />
                <span className="text-caption" style={{ color: 'var(--color-text-secondary)' }}>
                  {formatNumber(summary.totalPhotos)} Photos
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <div className="w-2 h-2 rounded-full bg-teal-400" />
                <span className="text-caption" style={{ color: 'var(--color-text-secondary)' }}>
                  {formatNumber(summary.totalVideos)} Videos
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <div className="w-2 h-2 rounded-full bg-zinc-500" />
                <span className="text-caption" style={{ color: 'var(--color-text-secondary)' }}>
                  {formatNumber(summary.totalJsonSidecars)} Sidecars
                </span>
              </div>
            </div>
          </div>

          {/* Grid of frosted glass tiles */}
          <div className="grid grid-cols-3 gap-4 stagger-children">
            
            {/* Matched sidecars tile */}
            <div 
              className="relative p-5 glass rounded-xl flex flex-col justify-between h-36 hover:scale-[1.02] shadow-md group hover-glow-blue"
            >
              <div className="flex justify-between items-start">
                <span className="text-xl">🔗</span>
                <span className="text-caption px-2 py-0.5 rounded-full bg-white/[0.06] text-zinc-400 font-mono">
                  {formatPercentage(metadata.matchedSidecars, totalMedia)}
                </span>
              </div>
              <div>
                <p className="text-large-title font-medium leading-none mb-1.5">{metadata.matchedSidecars}</p>
                <p className="text-caption" style={{ color: 'var(--color-text-secondary)' }}>Sidecars Matched</p>
              </div>
            </div>

            {/* Missing dates tile */}
            <div 
              onClick={() => handleTileClick('missingDates')}
              className={`relative p-5 glass rounded-xl flex flex-col justify-between h-36 hover:scale-[1.02] shadow-md group ${metadata.missingDates > 0 ? 'cursor-pointer hover-glow-orange' : 'hover-glow-default'}`}
            >
              <div className="flex justify-between items-start">
                <span className="text-xl">📅</span>
                {metadata.missingDates > 0 && (
                  <span className="w-2 h-2 rounded-full bg-apple-orange animate-pulse-soft" />
                )}
              </div>
              <div>
                <p className={`text-large-title font-medium leading-none mb-1.5 ${metadata.missingDates > 0 ? 'text-apple-orange' : ''}`}>
                  {metadata.missingDates}
                </p>
                <div className="flex items-center justify-between">
                  <p className="text-caption" style={{ color: 'var(--color-text-secondary)' }}>Missing Dates</p>
                  {metadata.missingDates > 0 && <span className="text-caption text-apple-blue opacity-0 group-hover:opacity-100 transition-opacity">View →</span>}
                </div>
              </div>
            </div>

            {/* Missing location tile */}
            <div 
              onClick={() => handleTileClick('missingLocation')}
              className={`relative p-5 glass rounded-xl flex flex-col justify-between h-36 hover:scale-[1.02] shadow-md group ${metadata.missingLocation > 0 ? 'cursor-pointer hover-glow-default' : 'hover-glow-default'}`}
            >
              <div className="flex justify-between items-start">
                <span className="text-xl">📍</span>
                {metadata.missingLocation > 0 && (
                  <span className="w-1.5 h-1.5 rounded-full bg-zinc-500" />
                )}
              </div>
              <div>
                <p className="text-large-title font-medium leading-none mb-1.5">{metadata.missingLocation}</p>
                <div className="flex items-center justify-between">
                  <p className="text-caption" style={{ color: 'var(--color-text-secondary)' }}>Missing Locations</p>
                  {metadata.missingLocation > 0 && <span className="text-caption text-apple-blue opacity-0 group-hover:opacity-100 transition-opacity">View →</span>}
                </div>
              </div>
            </div>

            {/* Date Conflicts tile */}
            <div 
              onClick={() => handleTileClick('dateConflicts')}
              className={`relative p-5 glass rounded-xl flex flex-col justify-between h-36 hover:scale-[1.02] shadow-md group ${metadata.dateConflicts > 0 ? 'cursor-pointer hover-glow-red' : 'hover-glow-default'}`}
            >
              <div className="flex justify-between items-start">
                <span className="text-xl">⏱</span>
                {metadata.dateConflicts > 0 && (
                  <span className="w-2 h-2 rounded-full bg-apple-red animate-pulse-soft" />
                )}
              </div>
              <div>
                <p className={`text-large-title font-medium leading-none mb-1.5 ${metadata.dateConflicts > 0 ? 'text-apple-red' : ''}`}>
                  {metadata.dateConflicts}
                </p>
                <div className="flex items-center justify-between">
                  <p className="text-caption" style={{ color: 'var(--color-text-secondary)' }}>Date Conflicts</p>
                  {metadata.dateConflicts > 0 && <span className="text-caption text-apple-blue opacity-0 group-hover:opacity-100 transition-opacity">View →</span>}
                </div>
              </div>
            </div>

            {/* Duplicates tile */}
            <div 
              onClick={() => handleTileClick('duplicates')}
              className={`relative p-5 glass rounded-xl flex flex-col justify-between h-36 hover:scale-[1.02] shadow-md group ${duplicates.totalGroups > 0 ? 'cursor-pointer hover-glow-blue' : 'hover-glow-default'}`}
            >
              <div className="flex justify-between items-start">
                <span className="text-xl">🔄</span>
                {duplicates.totalGroups > 0 && (
                  <span className="w-1.5 h-1.5 rounded-full bg-apple-blue" />
                )}
              </div>
              <div>
                <p className="text-large-title font-medium leading-none mb-1.5">{duplicates.totalGroups}</p>
                <div className="flex items-center justify-between">
                  <p className="text-caption" style={{ color: 'var(--color-text-secondary)' }}>Duplicate Groups</p>
                  {duplicates.totalGroups > 0 && <span className="text-caption text-apple-blue opacity-0 group-hover:opacity-100 transition-opacity">View →</span>}
                </div>
              </div>
            </div>

            {/* Live Photos tile */}
            <div 
              className="relative p-5 glass rounded-xl flex flex-col justify-between h-36 hover:scale-[1.02] shadow-md group hover-glow-default"
            >
              <div className="flex justify-between items-start">
                <span className="text-xl">📱</span>
                <span className="text-caption px-2 py-0.5 rounded-full bg-white/[0.06] text-zinc-400 font-mono">Pairs</span>
              </div>
              <div>
                <p className="text-large-title font-medium leading-none mb-1.5">{livePhotos.pairedCount}</p>
                <p className="text-caption" style={{ color: 'var(--color-text-secondary)' }}>Live Photos</p>
              </div>
            </div>

            {/* Orphaned JSONs tile */}
            <div 
              onClick={() => handleTileClick('unmatchedSidecars')}
              className={`relative p-5 glass rounded-xl flex flex-col justify-between h-36 hover:scale-[1.02] shadow-md group ${metadata.unmatchedSidecars > 0 ? 'cursor-pointer hover-glow-orange' : 'hover-glow-default'}`}
            >
              <div className="flex justify-between items-start">
                <span className="text-xl">📁</span>
                {metadata.unmatchedSidecars > 0 && (
                  <span className="w-2 h-2 rounded-full bg-apple-orange animate-pulse-soft" />
                )}
              </div>
              <div>
                <p className={`text-large-title font-medium leading-none mb-1.5 ${metadata.unmatchedSidecars > 0 ? 'text-apple-orange' : ''}`}>
                  {metadata.unmatchedSidecars}
                </p>
                <div className="flex items-center justify-between">
                  <p className="text-caption" style={{ color: 'var(--color-text-secondary)' }}>Orphaned JSONs</p>
                  {metadata.unmatchedSidecars > 0 && <span className="text-caption text-apple-blue opacity-0 group-hover:opacity-100 transition-opacity">View →</span>}
                </div>
              </div>
            </div>

            {/* Albums detected tile */}
            <div 
              className="relative p-5 glass rounded-xl flex flex-col justify-between h-36 hover:scale-[1.02] shadow-md group hover-glow-default"
            >
              <div className="flex justify-between items-start">
                <span className="text-xl">🗂</span>
                <span className="text-caption px-2 py-0.5 rounded-full bg-white/[0.06] text-zinc-400 font-mono">Folders</span>
              </div>
              <div>
                <p className="text-large-title font-medium leading-none mb-1.5">{albums.count}</p>
                <p className="text-caption truncate" style={{ color: 'var(--color-text-secondary)' }}>Albums Detected</p>
              </div>
            </div>

          </div>

          {/* Minimal security statement */}
          <div className="flex items-center gap-3 p-4 rounded-lg bg-white/[0.02] border border-white/5 animate-fade-in">
            <div className="w-1.5 h-1.5 rounded-full bg-apple-green flex-shrink-0 animate-pulse-soft" />
            <p className="text-caption" style={{ color: 'var(--color-text-secondary)' }}>
              <strong>Read-only Diagnostics.</strong> Original library is untouched. No metadata modifications or file operations have been performed.
            </p>
          </div>

          {/* Repair & Migration Config Panel */}
          <div className="p-6 rounded-xl border border-white/5 space-y-6 animate-fade-in" style={{ background: 'rgba(255,255,255,0.01)' }}>
            <div>
              <h3 className="text-title-3 font-semibold mb-1" style={{ color: 'var(--color-text-primary)' }}>Configure Repair & Export</h3>
              <p className="text-caption text-zinc-500">Choose how you want to organize your fixed media library.</p>
            </div>

            {/* Profile Selection */}
            <div className="space-y-3 titlebar-no-drag">
              <label className="text-caption font-medium block text-zinc-400">Export Profile Presets</label>
              <div className="grid grid-cols-3 gap-3">
                {[
                  { id: 'clean', title: 'Clean Folders', desc: 'YYYY/MM/Album structure' },
                  { id: 'apple', title: 'Apple Photos', desc: 'Flat, matches Live Photos' },
                  { id: 'immich', title: 'Self-Hosted', desc: 'Clean YYYY-MM structure' },
                ].map(p => (
                  <button
                    key={p.id}
                    onClick={() => setProfile(p.id)}
                    className="flex flex-col text-left p-3.5 rounded-lg border text-caption transition-all cursor-pointer"
                    style={{
                      background: profile === p.id ? 'rgba(0,122,255,0.06)' : 'transparent',
                      borderColor: profile === p.id ? '#007AFF' : 'var(--color-border-subtle)',
                    }}
                  >
                    <span className="font-semibold block mb-0.5 text-zinc-200">{p.title}</span>
                    <span className="text-caption text-zinc-500 leading-tight">{p.desc}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Destination Selector */}
            <div className="space-y-2 titlebar-no-drag">
              <label className="text-caption font-medium block text-zinc-400">Destination Directory</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={destination}
                  onChange={(e) => setDestination(e.target.value)}
                  className="flex-1 bg-white/[0.03] border border-white/10 rounded-md px-3 py-2 text-caption focus:border-apple-blue outline-none text-zinc-300 font-mono"
                  placeholder="Select output folder..."
                />
                <button
                  onClick={handleBrowseDest}
                  className="btn-secondary whitespace-nowrap text-caption py-2"
                >
                  Browse
                </button>
              </div>
            </div>

            {/* Submit Button */}
            <div className="pt-2 flex justify-end titlebar-no-drag">
              <button
                onClick={() => onStartRepair({ sourcePath: folderPath, destinationPath: destination, profile })}
                className="btn-primary w-full sm:w-auto font-medium"
                style={{ padding: '10px 24px' }}
              >
                Start Repair & Export
              </button>
            </div>
          </div>

        </div>
      </div>
    </div>
  );
}
