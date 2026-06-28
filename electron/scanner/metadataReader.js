import exifr from 'exifr';

/**
 * @typedef {Object} DateConflict
 * @property {string} file     — Absolute path to the media file
 * @property {string} exifDate — ISO string of the EXIF date
 * @property {string} jsonDate — ISO string of the JSON sidecar date
 */

/**
 * @typedef {Object} MetadataResult
 * @property {string[]}       missingDates    — Abs paths of files with no date in EXIF or sidecar
 * @property {string[]}       missingLocation — Abs paths of files with no GPS in EXIF or sidecar
 * @property {DateConflict[]} dateConflicts   — Files where EXIF and JSON dates differ by >24 hours
 */

/** 24 hours in milliseconds */
const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Read EXIF/GPS metadata from media files and cross-reference with
 * Google Takeout JSON sidecar data.
 *
 * @param {string[]}                        mediaFiles      — Absolute paths to media files
 * @param {Map<string, import('./takeoutParser.js').ParsedJsonData>} matchedSidecars — mediaPath → parsed JSON
 * @param {(current: number, total: number) => void} [onProgress]
 * @param {AbortSignal}                     [abortSignal]
 * @returns {Promise<MetadataResult>}
 */
export async function readMetadata(mediaFiles, matchedSidecars, onProgress, abortSignal) {
  /** @type {string[]} */
  const missingDates = [];
  /** @type {string[]} */
  const missingLocation = [];
  /** @type {DateConflict[]} */
  const dateConflicts = [];

  const total = mediaFiles.length;
  let completed = 0;

  // Process in batches to limit memory pressure
  const BATCH_SIZE = 20;

  for (let i = 0; i < mediaFiles.length; i += BATCH_SIZE) {
    if (abortSignal?.aborted) break;

    const batch = mediaFiles.slice(i, i + BATCH_SIZE);

    await Promise.all(
      batch.map(async (filePath) => {
        let exifDate = null;
        let exifGps = null;

        // ── Read EXIF ──────────────────────────────────────────────
        try {
          const exif = await exifr.parse(filePath, {
            pick: [
              'DateTimeOriginal', 'CreateDate', 'ModifyDate',
              'GPSLatitude', 'GPSLongitude',
              'latitude', 'longitude',
            ],
            silentErrors: true,
          });

          if (exif) {
            // Date: prefer DateTimeOriginal > CreateDate > ModifyDate
            exifDate = exif.DateTimeOriginal ?? exif.CreateDate ?? exif.ModifyDate ?? null;
            if (exifDate && !(exifDate instanceof Date)) {
              exifDate = new Date(exifDate);
            }

            // GPS: exifr normalises to latitude/longitude when possible
            const lat = exif.latitude ?? exif.GPSLatitude;
            const lng = exif.longitude ?? exif.GPSLongitude;
            if (lat != null && lng != null && !(lat === 0 && lng === 0)) {
              exifGps = { latitude: lat, longitude: lng };
            }
          }
        } catch {
          // EXIF parse failure — treat as missing
        }

        // ── Sidecar data ───────────────────────────────────────────
        const sidecar = matchedSidecars.get(filePath);
        const jsonDate = sidecar?.photoTakenTime ?? sidecar?.creationTime ?? null;
        const jsonGps = sidecar?.geoData ?? sidecar?.geoDataExif ?? null;

        // ── Missing dates ──────────────────────────────────────────
        const hasDate = exifDate || jsonDate;
        if (!hasDate) {
          missingDates.push(filePath);
        }

        // ── Missing location ───────────────────────────────────────
        const hasLocation = exifGps || jsonGps;
        if (!hasLocation) {
          missingLocation.push(filePath);
        }

        // ── Date conflicts (EXIF vs JSON differ by >24h) ──────────
        if (exifDate && jsonDate) {
          const diff = Math.abs(exifDate.getTime() - jsonDate.getTime());
          if (diff > DAY_MS) {
            dateConflicts.push({
              file: filePath,
              exifDate: exifDate.toISOString(),
              jsonDate: jsonDate.toISOString(),
            });
          }
        }
      }),
    );

    completed += batch.length;
    onProgress?.(Math.min(completed, total), total);
  }

  return { missingDates, missingLocation, dateConflicts };
}
