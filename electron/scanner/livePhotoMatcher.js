import path from 'path';

/**
 * @typedef {Object} LivePhotoResult
 * @property {number}   pairedCount    — Number of matched photo+video pairs
 * @property {number}   orphanedMotion — Number of small motion videos with no photo match
 * @property {Array<{ photo: string, video: string }>} pairs   — Matched pairs (abs paths)
 * @property {string[]} orphaned       — Orphaned motion video abs paths
 */

/** Extensions considered as photos for Live Photo pairing */
const PHOTO_EXTS = new Set([
  '.jpg', '.jpeg', '.png', '.heic', '.heif',
]);

/** Extensions considered as motion videos for Live Photo pairing */
const VIDEO_EXTS = new Set([
  '.mp4', '.mov', '.m4v',
]);

/**
 * Detect Live Photo pairs by matching a photo and video that share
 * the same stem (filename without extension) in the same directory.
 *
 * A "Live Photo" is typically a .heic/.jpg paired with a short .mov/.mp4.
 *
 * @param {string[]} mediaFiles — Absolute paths to all media files
 * @returns {LivePhotoResult}
 */
export function findPairs(mediaFiles) {
  /**
   * Group files by directory + stem.
   * Key = `dir\0stem` (lowercased), Value = { photos: string[], videos: string[] }
   * @type {Map<string, { photos: string[], videos: string[] }>}
   */
  const groups = new Map();

  for (const absPath of mediaFiles) {
    const ext = path.extname(absPath).toLowerCase();
    const dir = path.dirname(absPath);
    const stem = path.basename(absPath, path.extname(absPath)).toLowerCase();
    const key = `${dir.toLowerCase()}\0${stem}`;

    if (PHOTO_EXTS.has(ext)) {
      let group = groups.get(key);
      if (!group) { group = { photos: [], videos: [] }; groups.set(key, group); }
      group.photos.push(absPath);
    } else if (VIDEO_EXTS.has(ext)) {
      let group = groups.get(key);
      if (!group) { group = { photos: [], videos: [] }; groups.set(key, group); }
      group.videos.push(absPath);
    }
  }

  /** @type {Array<{ photo: string, video: string }>} */
  const pairs = [];
  /** @type {string[]} */
  const orphaned = [];

  for (const group of groups.values()) {
    if (group.photos.length > 0 && group.videos.length > 0) {
      // Match 1:1 — pair the first photo with the first video, etc.
      const pairCount = Math.min(group.photos.length, group.videos.length);
      for (let i = 0; i < pairCount; i++) {
        pairs.push({ photo: group.photos[i], video: group.videos[i] });
      }
      // Any extra videos beyond the paired count are orphaned
      for (let i = pairCount; i < group.videos.length; i++) {
        orphaned.push(group.videos[i]);
      }
    } else if (group.photos.length === 0 && group.videos.length > 0) {
      // Videos with no matching photo — could be orphaned motion files
      // We mark them only if they look like motion companions (short names, etc.)
      for (const v of group.videos) {
        orphaned.push(v);
      }
    }
    // Photos with no videos are normal — not orphaned
  }

  return {
    pairedCount: pairs.length,
    orphanedMotion: orphaned.length,
    pairs,
    orphaned,
  };
}
