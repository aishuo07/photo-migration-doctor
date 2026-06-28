import { createReadStream } from 'fs';
import { stat } from 'fs/promises';
import { createHash } from 'crypto';

/**
 * @typedef {Object} DuplicateGroup
 * @property {string}   hash     — SHA-256 hex digest
 * @property {string[]} files    — Absolute paths of duplicate files
 * @property {number}   sizeBytes — Size of each file in the group
 */

/**
 * @typedef {Object} DuplicateResult
 * @property {number}           totalGroups         — Number of duplicate groups
 * @property {number}           totalDuplicateFiles — Total files across all groups (excluding the "original")
 * @property {DuplicateGroup[]} groups              — The duplicate groups
 */

/**
 * Compute SHA-256 hash of a file using streaming reads.
 *
 * @param {string} filePath — Absolute path
 * @returns {Promise<string>} Hex-encoded SHA-256
 */
function hashFile(filePath) {
  return new Promise((resolve, reject) => {
    const hash = createHash('sha256');
    const stream = createReadStream(filePath);
    stream.on('data', (chunk) => hash.update(chunk));
    stream.on('end', () => resolve(hash.digest('hex')));
    stream.on('error', (err) => reject(err));
  });
}

/**
 * Find duplicate media files by SHA-256 content hash.
 *
 * Files are first grouped by size (only groups with ≥ 2 files are hashed)
 * to minimise I/O.
 *
 * @param {string[]}                        mediaFiles   — Absolute paths to media files
 * @param {(current: number, total: number) => void} [onProgress]
 * @param {AbortSignal}                     [abortSignal]
 * @param {Map<string, number>}             [sizeMap]    — Pre-computed size map (abs path → bytes)
 * @returns {Promise<DuplicateResult>}
 */
export async function findDuplicates(mediaFiles, onProgress, abortSignal, sizeMap) {
  // ── Step 1: Group files by size ────────────────────────────────────
  /** @type {Map<number, string[]>} size → [abs paths] */
  const sizeGroups = new Map();

  for (const f of mediaFiles) {
    let size = sizeMap?.get(f);
    if (size == null) {
      try {
        const s = await stat(f);
        size = s.size;
      } catch {
        continue;
      }
    }
    let group = sizeGroups.get(size);
    if (!group) { group = []; sizeGroups.set(size, group); }
    group.push(f);
  }

  // Only hash groups with ≥ 2 files of the same size
  const toHash = [];
  for (const [size, files] of sizeGroups) {
    if (files.length >= 2) {
      for (const f of files) {
        toHash.push({ file: f, size });
      }
    }
  }

  // ── Step 2: Hash candidates ────────────────────────────────────────
  /** @type {Map<string, { files: string[], size: number }>} hash → group */
  const hashGroups = new Map();
  let completed = 0;
  const total = toHash.length;

  // Process in batches for controlled concurrency
  const CONCURRENCY = 8;
  for (let i = 0; i < toHash.length; i += CONCURRENCY) {
    if (abortSignal?.aborted) break;

    const batch = toHash.slice(i, i + CONCURRENCY);
    const results = await Promise.all(
      batch.map(async ({ file, size }) => {
        try {
          const hash = await hashFile(file);
          return { file, size, hash };
        } catch {
          return null;
        }
      }),
    );

    for (const r of results) {
      if (!r) continue;
      let group = hashGroups.get(r.hash);
      if (!group) { group = { files: [], size: r.size }; hashGroups.set(r.hash, group); }
      group.files.push(r.file);
    }

    completed += batch.length;
    onProgress?.(completed, total);
  }

  // ── Step 3: Collect groups with actual duplicates ──────────────────
  /** @type {DuplicateGroup[]} */
  const groups = [];

  for (const [hash, group] of hashGroups) {
    if (group.files.length >= 2) {
      groups.push({
        hash,
        files: group.files,
        sizeBytes: group.size,
      });
    }
  }

  // Sort by wasted space descending
  groups.sort((a, b) => (b.sizeBytes * (b.files.length - 1)) - (a.sizeBytes * (a.files.length - 1)));

  const totalDuplicateFiles = groups.reduce((sum, g) => sum + g.files.length - 1, 0);

  return {
    totalGroups: groups.length,
    totalDuplicateFiles,
    groups,
  };
}
