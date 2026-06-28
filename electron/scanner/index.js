import { readdir, stat } from 'fs/promises';
import path from 'path';
import { matchSidecars } from './takeoutParser.js';
import { readMetadata } from './metadataReader.js';
import { findDuplicates } from './duplicateDetector.js';
import { findPairs } from './livePhotoMatcher.js';
import { detectAlbums } from './albumDetector.js';

/** @type {Set<string>} Photo extensions (lowercase, with dot) */
const PHOTO_EXTS = new Set([
  '.jpg', '.jpeg', '.png', '.heic', '.heif', '.webp',
  '.tiff', '.tif', '.bmp', '.gif', '.cr2', '.nef',
  '.arw', '.dng', '.raw',
]);

/** @type {Set<string>} Video extensions (lowercase, with dot) */
const VIDEO_EXTS = new Set([
  '.mp4', '.mov', '.avi', '.mkv', '.3gp', '.m4v', '.wmv',
]);

/**
 * @typedef {Object} ClassifiedFiles
 * @property {string[]} photos   — Absolute paths to photo files
 * @property {string[]} videos   — Absolute paths to video files
 * @property {string[]} jsons    — Absolute paths to JSON sidecar files
 * @property {string[]} others   — Absolute paths to uncategorised files
 * @property {string[]} all      — Every absolute path discovered
 * @property {number}   totalSize — Cumulative byte size of every file
 */

/**
 * @typedef {Object} ProgressEvent
 * @property {string} phase   — Current processing phase
 * @property {number} current — Items completed so far
 * @property {number} total   — Total items in this phase
 * @property {string} message — Human-readable status message
 */

/**
 * Recursively walk a directory and collect every file path.
 *
 * @param {string}      dir         — Directory to walk
 * @param {string[]}    accumulator — Array that collects absolute paths
 * @param {Map<string,number>} sizeMap — Map from abs path → file size
 * @param {AbortSignal} [abortSignal]
 * @returns {Promise<void>}
 */
async function walkDir(dir, accumulator, sizeMap, abortSignal) {
  if (abortSignal?.aborted) return;

  let entries;
  try {
    entries = await readdir(dir, { withFileTypes: true });
  } catch {
    // Permission denied / broken symlink — skip silently
    return;
  }

  for (const entry of entries) {
    if (abortSignal?.aborted) return;

    const fullPath = path.join(dir, entry.name);

    if (entry.isDirectory()) {
      await walkDir(fullPath, accumulator, sizeMap, abortSignal);
    } else if (entry.isFile()) {
      try {
        const s = await stat(fullPath);
        sizeMap.set(fullPath, s.size);
        accumulator.push(fullPath);
      } catch {
        // Stat failed — skip
      }
    }
  }
}

/**
 * Classify an array of absolute paths into photos, videos, JSONs and others.
 *
 * @param {string[]} files — Absolute file paths
 * @returns {ClassifiedFiles}
 */
function classifyFiles(files, sizeMap) {
  const photos = [];
  const videos = [];
  const jsons = [];
  const others = [];
  let totalSize = 0;

  for (const f of files) {
    const ext = path.extname(f).toLowerCase();
    if (PHOTO_EXTS.has(ext)) photos.push(f);
    else if (VIDEO_EXTS.has(ext)) videos.push(f);
    else if (ext === '.json') jsons.push(f);
    else others.push(f);

    totalSize += sizeMap.get(f) ?? 0;
  }

  return { photos, videos, jsons, others, all: files, totalSize };
}

/**
 * Run a full scan on the given folder.
 *
 * @param {string}                          folderPath   — Root folder to scan
 * @param {(event: ProgressEvent) => void}  [onProgress] — Optional progress callback
 * @param {AbortSignal}                     [abortSignal] — Optional cancellation signal
 * @returns {Promise<import('./types').ScanResult>}
 */
export async function runScan(folderPath, onProgress, abortSignal) {
  const startTime = Date.now();

  const emit = (phase, current, total, message) => {
    if (onProgress) {
      onProgress({ phase, current, total, message });
    }
  };

  // ── Phase 1: Walk & Classify ───────────────────────────────────────
  emit('walk', 0, 0, 'Scanning folder structure…');
  const allFiles = [];
  /** @type {Map<string,number>} */
  const sizeMap = new Map();
  await walkDir(folderPath, allFiles, sizeMap, abortSignal);

  if (abortSignal?.aborted) throw new DOMException('Scan aborted', 'AbortError');

  const classified = classifyFiles(allFiles, sizeMap);
  const mediaFiles = [...classified.photos, ...classified.videos];

  emit('walk', allFiles.length, allFiles.length,
    `Found ${allFiles.length} files (${classified.photos.length} photos, ${classified.videos.length} videos, ${classified.jsons.length} JSON sidecars)`);

  // ── Phase 2: Google Takeout JSON Matching ──────────────────────────
  emit('sidecar', 0, classified.jsons.length, 'Matching JSON sidecars…');
  const sidecarResult = await matchSidecars(allFiles);
  emit('sidecar', classified.jsons.length, classified.jsons.length,
    `Matched ${sidecarResult.matched.size} sidecars, ${sidecarResult.unmatchedSidecars.length} unmatched`);

  if (abortSignal?.aborted) throw new DOMException('Scan aborted', 'AbortError');

  // ── Phase 3: EXIF / Metadata ───────────────────────────────────────
  emit('metadata', 0, mediaFiles.length, 'Reading EXIF metadata…');
  const metadataResult = await readMetadata(
    mediaFiles, sidecarResult.matched, onProgress ? (cur, tot) => {
      emit('metadata', cur, tot, `Reading metadata ${cur}/${tot}…`);
    } : undefined,
    abortSignal,
  );

  if (abortSignal?.aborted) throw new DOMException('Scan aborted', 'AbortError');

  // ── Phase 4: Duplicate Detection ───────────────────────────────────
  emit('duplicates', 0, mediaFiles.length, 'Hashing files for duplicate detection…');
  const dupResult = await findDuplicates(
    mediaFiles, onProgress ? (cur, tot) => {
      emit('duplicates', cur, tot, `Hashing files ${cur}/${tot}…`);
    } : undefined,
    abortSignal,
    sizeMap,
  );

  if (abortSignal?.aborted) throw new DOMException('Scan aborted', 'AbortError');

  // ── Phase 5: Live Photo Pairing ────────────────────────────────────
  emit('livePhotos', 0, mediaFiles.length, 'Detecting Live Photo pairs…');
  const liveResult = findPairs(mediaFiles);
  emit('livePhotos', mediaFiles.length, mediaFiles.length,
    `Found ${liveResult.pairedCount} Live Photo pairs, ${liveResult.orphanedMotion} orphaned motion files`);

  if (abortSignal?.aborted) throw new DOMException('Scan aborted', 'AbortError');

  // ── Phase 6: Album Detection ───────────────────────────────────────
  emit('albums', 0, 1, 'Detecting album structure…');
  const albumResult = detectAlbums(folderPath, mediaFiles);
  emit('albums', 1, 1, `Detected ${albumResult.count} albums`);

  // ── Assemble ScanResult ────────────────────────────────────────────
  const relPath = (p) => path.relative(folderPath, p);

  /** @type {import('./types').ScanResult} */
  const result = {
    summary: {
      totalFiles: allFiles.length,
      totalPhotos: classified.photos.length,
      totalVideos: classified.videos.length,
      totalJsonSidecars: classified.jsons.length,
      totalOtherFiles: classified.others.length,
      totalSizeBytes: classified.totalSize,
    },
    metadata: {
      matchedSidecars: sidecarResult.matched.size,
      unmatchedSidecars: sidecarResult.unmatchedSidecars.length,
      unmatchedMedia: sidecarResult.unmatchedMedia.length,
      missingDates: metadataResult.missingDates.length,
      missingLocation: metadataResult.missingLocation.length,
      dateConflicts: metadataResult.dateConflicts.length,
    },
    duplicates: {
      totalGroups: dupResult.totalGroups,
      totalDuplicateFiles: dupResult.totalDuplicateFiles,
      groups: dupResult.groups.map((g) => ({
        hash: g.hash,
        files: g.files.map(relPath),
        sizeBytes: g.sizeBytes,
      })),
    },
    livePhotos: {
      pairedCount: liveResult.pairedCount,
      orphanedMotion: liveResult.orphanedMotion,
      pairs: liveResult.pairs.map((p) => ({
        photo: relPath(p.photo),
        video: relPath(p.video),
      })),
      orphaned: liveResult.orphaned.map(relPath),
    },
    albums: albumResult,
    files: {
      missingDates: metadataResult.missingDates.map(relPath),
      missingLocation: metadataResult.missingLocation.map(relPath),
      unmatchedSidecars: sidecarResult.unmatchedSidecars.map(relPath),
      unmatchedMedia: sidecarResult.unmatchedMedia.map(relPath),
      dateConflicts: metadataResult.dateConflicts.map((c) => ({
        file: relPath(c.file),
        exifDate: c.exifDate,
        jsonDate: c.jsonDate,
      })),
      orphanedMotion: liveResult.orphaned.map(relPath),
    },
    scanDuration: Date.now() - startTime,
    folderPath,
  };

  emit('done', 1, 1, 'Scan complete.');
  return result;
}
