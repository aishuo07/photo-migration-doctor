import { readFile } from 'fs/promises';
import path from 'path';

/**
 * @typedef {Object} ParsedJsonData
 * @property {Date|null}   photoTakenTime  — Parsed photo-taken timestamp
 * @property {Date|null}   creationTime    — Parsed creation timestamp
 * @property {{ latitude: number, longitude: number }|null} geoData
 * @property {{ latitude: number, longitude: number }|null} geoDataExif
 * @property {string}      title
 * @property {string}      description
 * @property {boolean}     favorited
 */

/**
 * @typedef {Object} SidecarResult
 * @property {Map<string, ParsedJsonData>} matched           — mediaAbsPath → parsed JSON data
 * @property {string[]}                    unmatchedSidecars  — JSON paths with no media match
 * @property {string[]}                    unmatchedMedia     — Media paths with no sidecar
 */

const MEDIA_EXTS = new Set([
  '.jpg', '.jpeg', '.png', '.heic', '.heif', '.webp',
  '.tiff', '.tif', '.bmp', '.gif', '.cr2', '.nef',
  '.arw', '.dng', '.raw',
  '.mp4', '.mov', '.avi', '.mkv', '.3gp', '.m4v', '.wmv',
]);

/** Google Takeout truncates base filenames to roughly this many characters */
const TRUNCATION_LIMIT = 47;

/**
 * Parse a Google Takeout JSON sidecar and extract relevant fields.
 *
 * @param {string} jsonPath — Absolute path to the JSON sidecar
 * @returns {Promise<ParsedJsonData|null>}
 */
async function parseJsonSidecar(jsonPath) {
  try {
    const raw = await readFile(jsonPath, 'utf-8');
    const data = JSON.parse(raw);

    const parseTs = (ts) => {
      if (!ts?.timestamp) return null;
      const epoch = Number(ts.timestamp);
      if (Number.isNaN(epoch) || epoch === 0) return null;
      return new Date(epoch * 1000);
    };

    const parseGeo = (geo) => {
      if (!geo) return null;
      const lat = geo.latitudeE7 != null ? geo.latitudeE7 / 1e7 : Number(geo.latitude);
      const lng = geo.longitudeE7 != null ? geo.longitudeE7 / 1e7 : Number(geo.longitude);
      if (Number.isNaN(lat) || Number.isNaN(lng)) return null;
      if (lat === 0 && lng === 0) return null;
      return { latitude: lat, longitude: lng };
    };

    return {
      photoTakenTime: parseTs(data.photoTakenTime),
      creationTime: parseTs(data.creationTime),
      geoData: parseGeo(data.geoData),
      geoDataExif: parseGeo(data.geoDataExif),
      title: data.title ?? '',
      description: data.description ?? '',
      favorited: data.favorited ?? false,
    };
  } catch {
    return null;
  }
}

/**
 * Given a JSON sidecar path, return candidate media paths it could belong to.
 *
 * Handles patterns:
 *  1. Classic:        photo.jpg.json             → photo.jpg
 *  2. Supplemental:   photo.jpg.supplemental-metadata.json → photo.jpg
 *  3. Counter suffix: photo.jpg(1).json          → photo(1).jpg
 *  4. Counter+sup:    photo.jpg(1).supplemental-metadata.json → photo(1).jpg
 *  5. Edited:         photo-edited.jpg.json      → photo-edited.jpg & photo.jpg
 *  6. Truncated:      <47 char stem>.json        → prefix-match against media set
 *
 * @param {string}      jsonAbsPath — Absolute path to the JSON file
 * @param {Set<string>} mediaKeySet — Set of lowercased media absolute paths
 * @returns {string[]}  Candidate lowercased absolute paths
 */
function candidateMediaPaths(jsonAbsPath, mediaKeySet) {
  const dir = path.dirname(jsonAbsPath);
  let base = path.basename(jsonAbsPath);
  const candidates = [];

  // Must end with .json
  if (!base.toLowerCase().endsWith('.json')) return candidates;
  base = base.slice(0, -5);

  // Strip .supplemental-metadata suffix
  const supSuffix = '.supplemental-metadata';
  if (base.toLowerCase().endsWith(supSuffix.toLowerCase())) {
    base = base.slice(0, -supSuffix.length);
  }

  // Check for counter suffix pattern:  name.ext(N)
  const counterMatch = base.match(/^(.+\.\w+)\((\d+)\)$/);

  if (counterMatch) {
    const innerName = counterMatch[1]; // e.g. "photo.jpg"
    const counter = counterMatch[2];
    const ext = path.extname(innerName);
    const stem = innerName.slice(0, -ext.length);

    // Recompose: photo(1).jpg
    const recomposed = `${stem}(${counter})${ext}`;
    candidates.push(path.join(dir, recomposed).toLowerCase());
    // Also try plain name
    candidates.push(path.join(dir, innerName).toLowerCase());
  } else {
    // Straight match
    candidates.push(path.join(dir, base).toLowerCase());
  }

  // Edited variant: strip "-edited" suffix from stem
  const ext = path.extname(base);
  const stem = ext ? base.slice(0, -ext.length) : base;

  if (stem.toLowerCase().endsWith('-edited')) {
    const original = stem.slice(0, -7) + ext;
    candidates.push(path.join(dir, original).toLowerCase());
  }

  // Truncated filename matching
  const truncStem = counterMatch
    ? path.basename(counterMatch[1], path.extname(counterMatch[1]))
    : stem;

  if (truncStem.length >= TRUNCATION_LIMIT) {
    const prefix = path.join(dir, truncStem).toLowerCase();
    for (const m of mediaKeySet) {
      if (m.startsWith(prefix) && !candidates.includes(m)) {
        candidates.push(m);
      }
    }
  }

  return candidates;
}

/**
 * Match Google Takeout JSON sidecar files to their corresponding media files.
 *
 * @param {string[]} allFiles — Every absolute file path discovered in the scan
 * @returns {Promise<SidecarResult>}
 */
export async function matchSidecars(allFiles) {
  const mediaFiles = [];
  const jsonFiles = [];

  for (const f of allFiles) {
    const ext = path.extname(f).toLowerCase();
    if (MEDIA_EXTS.has(ext)) mediaFiles.push(f);
    else if (ext === '.json') jsonFiles.push(f);
  }

  // Build lookup: lowercased abs path → original abs path
  /** @type {Map<string, string>} */
  const mediaLookup = new Map();
  for (const m of mediaFiles) {
    mediaLookup.set(m.toLowerCase(), m);
  }
  const mediaKeySet = new Set(mediaLookup.keys());

  /** @type {Map<string, ParsedJsonData>} */
  const matched = new Map();
  const unmatchedSidecars = [];
  const matchedMediaKeys = new Set();

  // Two-pass: first find matches, then parse only matched JSONs
  const matchedPairs = []; // { jsonPath, mediaAbsPath }

  for (const jsonPath of jsonFiles) {
    const candidates = candidateMediaPaths(jsonPath, mediaKeySet);
    let found = false;

    for (const candidate of candidates) {
      const original = mediaLookup.get(candidate);
      if (original && !matchedMediaKeys.has(candidate)) {
        matchedPairs.push({ jsonPath, mediaAbsPath: original });
        matchedMediaKeys.add(candidate);
        found = true;
        break;
      }
    }

    if (!found) {
      unmatchedSidecars.push(jsonPath);
    }
  }

  // Parse only matched JSON files (async, parallel with concurrency limit)
  const BATCH_SIZE = 50;
  for (let i = 0; i < matchedPairs.length; i += BATCH_SIZE) {
    const batch = matchedPairs.slice(i, i + BATCH_SIZE);
    const results = await Promise.all(
      batch.map(async ({ jsonPath, mediaAbsPath }) => {
        const parsed = await parseJsonSidecar(jsonPath);
        return { mediaAbsPath, parsed };
      }),
    );
    for (const { mediaAbsPath, parsed } of results) {
      if (parsed) {
        matched.set(mediaAbsPath, parsed);
      }
    }
  }

  // Unmatched media = those without any sidecar
  const unmatchedMedia = [];
  for (const [key, original] of mediaLookup) {
    if (!matchedMediaKeys.has(key)) {
      unmatchedMedia.push(original);
    }
  }

  return { matched, unmatchedSidecars, unmatchedMedia };
}
