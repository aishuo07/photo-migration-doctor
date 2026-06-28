import { useState, useEffect, useCallback } from 'react';
import DropZone from './components/DropZone';
import ScanProgress from './components/ScanProgress';
import ScanReport from './components/ScanReport';
import RepairProgress from './components/RepairProgress';
import RepairReport from './components/RepairReport';
import TrustBanner from './components/TrustBanner';

export default function App() {
  const [view, setView] = useState('idle'); // 'idle' | 'scanning' | 'report' | 'repairing' | 'repairReport'
  const [scanProgress, setScanProgress] = useState({});
  const [scanResult, setScanResult] = useState(null);
  const [repairProgress, setRepairProgress] = useState({});
  const [repairResult, setRepairResult] = useState(null);
  const [folderPath, setFolderPath] = useState('');
  const [error, setError] = useState('');
  const [isMac, setIsMac] = useState(true);

  useEffect(() => {
    // Detect platform
    window.api?.getPlatformInfo?.().then(info => {
      setIsMac(info?.isMac ?? true);
    });
  }, []);

  useEffect(() => {
    const preventDefault = (e) => e.preventDefault();
    window.addEventListener('dragover', preventDefault, false);
    window.addEventListener('drop', preventDefault, false);
    return () => {
      window.removeEventListener('dragover', preventDefault);
      window.removeEventListener('drop', preventDefault);
    };
  }, []);

  useEffect(() => {
    if (!window.api) return;
    const unsubscribe = window.api.onScanProgress((progress) => {
      setScanProgress(progress);
    });
    return () => unsubscribe?.();
  }, []);

  useEffect(() => {
    if (!window.api) return;
    const unsubscribe = window.api.onRepairProgress((progress) => {
      setRepairProgress(progress);
    });
    return () => unsubscribe?.();
  }, []);

  const handleFolderSelected = useCallback(async (path) => {
    setFolderPath(Array.isArray(path) ? 'Multiple Zip Files' : path);
    setView('scanning');
    setError('');
    setScanProgress({ phase: 'walking', current: 0, total: 0, message: 'Starting scan...' });

    try {
      const response = await window.api.startScan(path);
      if (response.success) {
        setScanResult(response.result);
        if (response.scanPath) {
          setFolderPath(response.scanPath);
        }
        setView('report');
      } else {
        setError(response.error || 'Scan failed');
        setView('idle');
      }
    } catch (err) {
      setError(err.message || 'Unexpected error');
      setView('idle');
    }
  }, []);

  const handleCancel = useCallback(async () => {
    await window.api?.cancelScan();
    setView('idle');
    setScanProgress({});
  }, []);

  const handleScanAnother = useCallback(async () => {
    await window.api?.cleanupTemp();
    setView('idle');
    setScanResult(null);
    setScanProgress({});
    setRepairResult(null);
    setRepairProgress({});
    setFolderPath('');
    setError('');
  }, []);

  const handleStartRepair = useCallback(async ({ sourcePath, destinationPath, profile }) => {
    setView('repairing');
    setRepairProgress({ phase: 'preparing', current: 0, total: 0, message: 'Preparing repair...' });
    setError('');

    try {
      const response = await window.api.startRepair(sourcePath, destinationPath, profile);
      if (response.success) {
        setRepairResult(response.result);
        setView('repairReport');
      } else {
        setError(response.error || 'Repair failed');
        setView('report');
      }
    } catch (err) {
      setError(err.message || 'Unexpected repair error');
      setView('report');
    }
  }, []);

  const handleCancelRepair = useCallback(async () => {
    await window.api?.cancelScan();
    setView('report');
    setRepairProgress({});
  }, []);

  return (
    <div className="flex flex-col h-screen" style={{ background: 'var(--color-surface-base)' }}>
      
      {/* Custom titlebar area */}
      <div
        className="titlebar-drag flex items-center justify-between flex-shrink-0"
        style={{
          height: 'var(--spacing-titlebar)',
          paddingLeft: isMac ? 80 : 16,
          paddingRight: 16,
          background: 'var(--color-surface-overlay)',
          backdropFilter: 'blur(40px) saturate(180%)',
          WebkitBackdropFilter: 'blur(40px) saturate(180%)',
          borderBottom: '1px solid var(--color-border-subtle)',
        }}
      >
        <div className="flex items-center gap-2.5">
          {/* App icon */}
          <div
            className="flex items-center justify-center"
            style={{
              width: 24,
              height: 24,
              borderRadius: 'var(--radius-xs)',
              background: 'linear-gradient(135deg, #007AFF, #5856D6)',
            }}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M14.5 4h-5L7 7H4a2 2 0 00-2 2v9a2 2 0 002 2h16a2 2 0 002-2V9a2 2 0 00-2-2h-3l-2.5-3z" />
              <circle cx="12" cy="13" r="3" />
            </svg>
          </div>
          <span className="text-headline" style={{ color: 'var(--color-text-secondary)' }}>
            Photo Migration Doctor
          </span>
        </div>

        {/* Right side — trust indicator */}
        {view === 'idle' && (
          <div className="titlebar-no-drag">
            <TrustBanner variant="compact" />
          </div>
        )}
      </div>

      {/* Main content */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Error toast */}
        {error && (
          <div
            className="mx-6 mt-4 flex items-center gap-3 px-4 py-3 rounded-lg animate-slide-up"
            style={{
              background: 'rgba(255, 69, 58, 0.08)',
              border: '1px solid rgba(255, 69, 58, 0.15)',
            }}
          >
            <span style={{ color: '#FF453A' }}>⚠</span>
            <p className="text-body flex-1" style={{ color: '#FF453A' }}>{error}</p>
            <button
              onClick={() => setError('')}
              className="text-caption font-medium"
              style={{ color: 'var(--color-text-tertiary)', cursor: 'pointer', background: 'none', border: 'none' }}
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Views */}
        {view === 'idle' && (
          <DropZone onFolderSelected={handleFolderSelected} />
        )}

        {view === 'scanning' && (
          <ScanProgress progress={scanProgress} onCancel={handleCancel} />
        )}

        {view === 'report' && scanResult && (
          <ScanReport
            result={scanResult}
            folderPath={folderPath}
            onScanAnother={handleScanAnother}
            onStartRepair={handleStartRepair}
          />
        )}

        {view === 'repairing' && (
          <RepairProgress progress={repairProgress} onCancel={handleCancelRepair} />
        )}

        {view === 'repairReport' && repairResult && (
          <RepairReport
            report={repairResult}
            onDone={handleScanAnother}
          />
        )}
      </div>

      {/* Bottom bar — minimal */}
      <div
        className="flex items-center justify-center py-2 flex-shrink-0"
        style={{
          borderTop: '1px solid var(--color-border-subtle)',
          background: 'var(--color-surface-overlay)',
          backdropFilter: 'blur(20px)',
          WebkitBackdropFilter: 'blur(20px)',
        }}
      >
        <p className="text-caption" style={{ color: 'var(--color-text-quaternary)' }}>
          Photo Migration Doctor v0.1 · Everything runs locally on your Mac
        </p>
      </div>
    </div>
  );
}
