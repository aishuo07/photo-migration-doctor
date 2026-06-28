import { runScan } from '../electron/scanner/index.js';

const testDir = '/Users/satyamsingh/.gemini/antigravity/scratch/photo-migration-doctor/test-takeout';

async function testScanner() {
  console.log('Running test scan on:', testDir);

  const progressEvents = [];
  const onProgress = (event) => {
    progressEvents.push(event);
    console.log(`[Progress] Phase: ${event.phase} | ${event.current}/${event.total} | ${event.message}`);
  };

  const startTime = Date.now();
  const result = await runScan(testDir, onProgress);
  const duration = Date.now() - startTime;

  console.log('\n--- SCAN RESULT ---');
  console.log('Scan Duration:', result.scanDuration, 'ms');
  console.log('Summary:', JSON.stringify(result.summary, null, 2));
  console.log('Metadata:', JSON.stringify(result.metadata, null, 2));
  console.log('Duplicates:', JSON.stringify(result.duplicates, null, 2));
  console.log('Live Photos:', JSON.stringify(result.livePhotos, null, 2));
  console.log('Albums:', JSON.stringify(result.albums, null, 2));
  console.log('Files Lists:', JSON.stringify(result.files, null, 2));
  console.log('-------------------\n');

  console.log('Verification:');
  const expectedPhotos = 9; // vacation, mountain, longName, sunset(1), monument, random, IMG_1234, original_file, duplicate_copy, no_metadata => wait, total photos?
  console.log(`Discovered files: ${result.summary.totalFiles}`);
  console.log(`Photos: ${result.summary.totalPhotos}`);
  console.log(`Videos: ${result.summary.totalVideos}`);
  console.log(`JSONs: ${result.summary.totalJsonSidecars}`);

  console.log('\nMatch checklist:');
  console.log('- Classic match (vacation.jpg):', result.metadata.matchedSidecars >= 1 ? 'OK' : 'FAIL');
  console.log('- Supplemental match (mountain.png):', result.files.unmatchedMedia.includes('mountain.png') ? 'FAIL' : 'OK');
  console.log('- Truncated match:', result.files.unmatchedMedia.includes('this_is_an_extremely_long_filename_for_a_photo_from_trip_to_goa_2023_very_long.jpg') ? 'FAIL' : 'OK');
  console.log('- Counter match (sunset(1).jpg):', result.files.unmatchedMedia.includes('sunset(1).jpg') ? 'FAIL' : 'OK');
  console.log('- Live Photo matching (IMG_1234):', result.livePhotos.pairedCount === 1 ? 'OK' : 'FAIL');
  console.log('- Duplicate detection:', result.duplicates.totalGroups === 1 ? 'OK' : 'FAIL');
  console.log('- Album count:', result.albums.count === 1 ? 'OK' : 'FAIL (should exclude date folders like Photos from 2023)');
}

testScanner().catch(console.error);
