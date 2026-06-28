export function formatBytes(bytes) {
  if (bytes === 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  const value = bytes / Math.pow(1024, i);
  return `${value < 10 ? value.toFixed(1) : Math.round(value)} ${units[i]}`;
}

export function formatNumber(n) {
  return new Intl.NumberFormat('en-US').format(n);
}

export function formatDuration(ms) {
  if (ms < 1000) return `${ms}ms`;
  const seconds = Math.floor(ms / 1000);
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;
  return `${minutes}m ${remainingSeconds}s`;
}

export function formatPercentage(value, total) {
  if (total === 0) return '0%';
  return `${((value / total) * 100).toFixed(1)}%`;
}

export function truncatePath(fullPath, maxLength = 45) {
  if (fullPath.length <= maxLength) return fullPath;
  const parts = fullPath.split('/');
  if (parts.length <= 2) return '...' + fullPath.slice(-maxLength);
  return parts[0] + '/.../' + parts.slice(-2).join('/');
}
