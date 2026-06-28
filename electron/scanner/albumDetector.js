import path from 'path';

/**
 * @typedef {Object} AlbumInfo
 * @property {string} name      — Album / folder display name
 * @property {number} fileCount — Number of media files in this album
 * @property {string} path      — Relative path from scan root to album folder
 */

/**
 * @typedef {Object} AlbumResult
 * @property {number}      count  — Total number of detected albums
 * @property {AlbumInfo[]} albums — List of album descriptors
 */

/**
 * Regex matching Google Takeout "Photos from YYYY" date-bucket folders.
 * These are treated as date-range folders rather than meaningful albums.
 */
const DATE_FOLDER_RE = /^Photos from \d{4}$/i;

/**
 * Detect album structure from the scanned media file paths.
 *
 * Every sub-directory that contains at least one media file is considered an album,
 * EXCEPT for "Photos from YYYY" date-bucket folders, which are tracked separately.
 *
 * @param {string}   basePath   — Root folder of the scan (absolute)
 * @param {string[]} mediaFiles — Absolute paths to every media file
 * @returns {AlbumResult}
 */
export function detectAlbums(basePath, mediaFiles) {
  /** @type {Map<string, number>} dirAbsPath → file count */
  const dirCounts = new Map();

  for (const absPath of mediaFiles) {
    const dir = path.dirname(absPath);
    dirCounts.set(dir, (dirCounts.get(dir) ?? 0) + 1);
  }

  /** @type {AlbumInfo[]} */
  const albums = [];

  for (const [dir, fileCount] of dirCounts) {
    const folderName = path.basename(dir);
    const relPath = path.relative(basePath, dir) || '.';

    // Skip the root itself (it's not an "album")
    if (relPath === '.') continue;

    // Skip date-bucket folders
    if (DATE_FOLDER_RE.test(folderName)) continue;

    albums.push({
      name: folderName,
      fileCount,
      path: relPath,
    });
  }

  // Sort by file count descending, then name ascending
  albums.sort((a, b) => b.fileCount - a.fileCount || a.name.localeCompare(b.name));

  return {
    count: albums.length,
    albums,
  };
}
