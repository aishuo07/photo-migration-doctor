import { readdir, stat, mkdir, copyFile, writeFile } from 'fs/promises';
import path from 'path';
import fs from 'fs';
import { ExifTool } from 'exiftool-vendored';
import { matchSidecars } from './takeoutParser.js';

/**
 * @typedef {Object} RepairProgress
 * @property {string} phase   — Current repair phase
 * @property {number} current — Files processed so far
 * @property {number} total   — Total files to process
 * @property {string} message — Current task message
 */

/**
 * Recursively list all files in directory.
 */
async function walk(dir, fileList = []) {
  const files = await readdir(dir);
  for (const file of files) {
    const filePath = path.join(dir, file);
    const fileStat = await stat(filePath);
    if (fileStat.isDirectory()) {
      await walk(filePath, fileList);
    } else {
      fileList.push(filePath);
    }
  }
  return fileList;
}

/**
 * Helper to convert epoch seconds timestamp to EXIF date format: YYYY:MM:DD HH:MM:SS
 */
function formatEpochToExif(epochSeconds) {
  if (!epochSeconds) return null;
  const d = new Date(Number(epochSeconds) * 1000);
  if (isNaN(d.getTime())) return null;
  
  const pad = (n) => String(n).padStart(2, '0');
  
  const yyyy = d.getFullYear();
  const mm = pad(d.getMonth() + 1);
  const dd = pad(d.getDate());
  const hh = pad(d.getHours());
  const min = pad(d.getMinutes());
  const ss = pad(d.getSeconds());
  
  return `${yyyy}:${mm}:${dd} ${hh}:${min}:${ss}`;
}

/**
 * Run the repair and migration pipeline.
 *
 * @param {string} sourcePath - Absolute path to original takeout folder
 * @param {string} destinationPath - Absolute path where repaired copy will be written
 * @param {string} profile - Output profile preset ('clean' | 'apple' | 'immich')
 * @param {(progress: RepairProgress) => void} [onProgress]
 * @param {AbortSignal} [abortSignal]
 */
export async function runRepair(sourcePath, destinationPath, profile, onProgress, abortSignal) {
  const startTime = Date.now();
  const localExiftool = new ExifTool({ maxProcs: 4 });
  
  const emit = (phase, current, total, message) => {
    if (onProgress) onProgress({ phase, current, total, message });
  };

  emit('preparing', 0, 0, 'Analysing directory…');

  // Ensure destination exists
  await mkdir(destinationPath, { recursive: true });

  // 1. Rescan files
  const allFiles = await walk(sourcePath);
  if (abortSignal?.aborted) throw new DOMException('Repair aborted', 'AbortError');

  // Match sidecars
  const sidecarResult = await matchSidecars(allFiles);
  
  const PHOTO_EXTS = new Set([
    '.jpg', '.jpeg', '.png', '.heic', '.heif', '.webp',
    '.tiff', '.tif', '.bmp', '.gif', '.cr2', '.nef',
    '.arw', '.dng', '.raw',
  ]);
  const VIDEO_EXTS = new Set([
    '.mp4', '.mov', '.avi', '.mkv', '.3gp', '.m4v', '.wmv',
  ]);

  const mediaFiles = allFiles.filter(f => {
    const ext = path.extname(f).toLowerCase();
    return PHOTO_EXTS.has(ext) || VIDEO_EXTS.has(ext);
  });

  const totalFiles = mediaFiles.length;
  emit('copying', 0, totalFiles, `Preparing to copy ${totalFiles} media files…`);

  const manifest = [];
  const collisionCounters = new Map(); // Keep track of duplicates or name collisions in flat folders

  // Batch process files (run copies and metadata injection)
  for (let i = 0; i < mediaFiles.length; i++) {
    if (abortSignal?.aborted) {
      // Release ExifTool immediately on abort
      await localExiftool.end();
      throw new DOMException('Repair aborted', 'AbortError');
    }

    const srcFile = mediaFiles[i];
    const relFile = path.relative(sourcePath, srcFile);
    const ext = path.extname(srcFile).toLowerCase();
    const stem = path.basename(srcFile, ext);

    emit('copying', i, totalFiles, `Processing ${path.basename(srcFile)} (${i + 1}/${totalFiles})…`);

    // Retrieve sidecar JSON data
    const sidecarData = sidecarResult.matched.get(srcFile);

    // Compute target subdirectories and filenames based on profile
    let targetSubDir = '';
    let targetFileName = path.basename(srcFile);

    let year = 'Unknown';
    let month = 'Unknown';

    if (sidecarData?.photoTakenTime?.timestamp) {
      const dateObj = new Date(Number(sidecarData.photoTakenTime.timestamp) * 1000);
      if (!isNaN(dateObj.getTime())) {
        year = String(dateObj.getFullYear());
        month = String(dateObj.getMonth() + 1).padStart(2, '0');
      }
    }

    if (profile === 'clean') {
      // Structure: YYYY/MM/AlbumName/filename
      const parentDirName = path.basename(path.dirname(srcFile));
      const isDateFolder = /^Photos from \d{4}$/.test(parentDirName) || parentDirName === 'Google Photos' || parentDirName === 'Takeout';
      
      const albumName = isDateFolder ? '' : parentDirName;
      targetSubDir = path.join(year, month, albumName);
    } else if (profile === 'apple') {
      // Apple Photos friendly flat structure: write to a single folder, resolve name collisions
      targetSubDir = 'Repaired Library';
      
      // Keep Live Photo matching stems identical
      // For general name collision:
      const nameKey = `${targetSubDir}/${stem.toLowerCase()}${ext}`;
      if (collisionCounters.has(nameKey)) {
        const count = collisionCounters.get(nameKey) + 1;
        collisionCounters.set(nameKey, count);
        targetFileName = `${stem}_${count}${ext}`;
      } else {
        collisionCounters.set(nameKey, 0);
      }
    } else {
      // Immich / self-hosted profile: flat folders structured by YYYY-MM
      targetSubDir = `${year}-${month}`;
    }

    const destDir = path.join(destinationPath, targetSubDir);
    await mkdir(destDir, { recursive: true });

    const destFile = path.join(destDir, targetFileName);

    // Write file copy
    try {
      await copyFile(srcFile, destFile);

      // Inject metadata
      const updates = {};
      const metadataFixed = {};

      if (sidecarData) {
        // 1. Photo Taken Timestamp
        if (sidecarData.photoTakenTime?.timestamp) {
          const exifDate = formatEpochToExif(sidecarData.photoTakenTime.timestamp);
          if (exifDate) {
            updates.DateTimeOriginal = exifDate;
            updates.CreateDate = exifDate;
            metadataFixed.date_original = exifDate;
          }
        }

        // 2. GPS Location
        const lat = sidecarData.geoDataExif?.latitude || sidecarData.geoData?.latitude;
        const lon = sidecarData.geoDataExif?.longitude || sidecarData.geoData?.longitude;
        // Skip 0.0/0.0 which are usually empty templates
        if (lat && lon && (lat !== 0 || lon !== 0)) {
          updates.GPSLatitude = lat;
          updates.GPSLongitude = lon;
          metadataFixed.gps = `${lat}, ${lon}`;
        }

        // 3. Title / Description
        if (sidecarData.title) {
          updates.Title = sidecarData.title;
        }
        if (sidecarData.description) {
          updates.Description = sidecarData.description;
          metadataFixed.description = sidecarData.description;
        }
      }

      // Write with ExifTool if there are updates
      if (Object.keys(updates).length > 0) {
        await localExiftool.write(destFile, updates);
        
        // ExifTool leaves a "_original" backup file by default in same directory when modifying.
        // We delete it immediately since we are writing a copy and don't want backup sidecars.
        const backupFile = `${destFile}_original`;
        if (fs.existsSync(backupFile)) {
          fs.unlinkSync(backupFile);
        }
      }

      // 4. Update File System dates (modification and access times) to match the taken date
      if (sidecarData?.photoTakenTime?.timestamp) {
        const epochMs = Number(sidecarData.photoTakenTime.timestamp) * 1000;
        const fsDate = new Date(epochMs);
        if (!isNaN(fsDate.getTime())) {
          // fs.utimes sets atime and mtime
          await fs.promises.utimes(destFile, fsDate, fsDate);
        }
      }

      manifest.push({
        input_file: relFile,
        output_file: path.relative(destinationPath, destFile),
        metadata_fixed: metadataFixed,
        status: 'success',
      });

    } catch (err) {
      console.error(`Failed to repair file: ${srcFile}`, err);
      
      let friendlyError = err.message || '';
      if (friendlyError.includes('looks more like a')) {
        friendlyError = 'Not a valid image or video format (file structure is empty or corrupted)';
      } else if (friendlyError.includes('BatchCluster has ended') || friendlyError.includes('cannot enqueue')) {
        friendlyError = 'Internal metadata process issue. Please restart the repair.';
      } else {
        // Strip out long absolute paths to keep errors readable
        friendlyError = friendlyError.replace(new RegExp(destinationPath, 'g'), '[dest]');
        friendlyError = friendlyError.replace(new RegExp(sourcePath, 'g'), '[src]');
      }

      manifest.push({
        input_file: relFile,
        status: 'failed',
        error: friendlyError,
      });
    }
  }

  // Release ExifTool resources
  await localExiftool.end();

  // 4. Save confidence manifest log
  const manifestPath = path.join(destinationPath, 'migration-manifest.json');
  await writeFile(manifestPath, JSON.stringify(manifest, null, 2), 'utf-8');

  emit('done', totalFiles, totalFiles, 'Repair complete.');

  const duration = Date.now() - startTime;
  
  const failures = manifest
    .filter(m => m.status === 'failed')
    .map(m => ({ file: m.input_file, error: m.error }));

  return {
    success: true,
    totalFiles,
    copiedCount: manifest.filter(m => m.status === 'success').length,
    failedCount: manifest.filter(m => m.status === 'failed').length,
    failures,
    durationMs: duration,
    manifestPath,
    destinationPath,
  };
}
