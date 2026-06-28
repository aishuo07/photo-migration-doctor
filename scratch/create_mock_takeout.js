import fs from 'fs/promises';
import path from 'path';

const testDir = '/Users/satyamsingh/.gemini/antigravity/scratch/photo-migration-doctor/test-takeout';

async function createMockTakeout() {
  await fs.mkdir(testDir, { recursive: true });

  // 1x1 transparent PNG & JPEG binary buffers for valid file structures
  const pngBuffer = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=', 'base64');
  const jpgBuffer = Buffer.from('/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=', 'base64');
  const dummyBuffer = Buffer.from('dummy-data-for-non-images');

  // 1. Classic pattern
  // photo.jpg + photo.jpg.json
  await fs.writeFile(path.join(testDir, 'vacation.jpg'), jpgBuffer);
  await fs.writeFile(path.join(testDir, 'vacation.jpg.json'), JSON.stringify({
    title: 'vacation.jpg',
    description: 'Nice beach vacation',
    photoTakenTime: { timestamp: '1672531200' }, // 2023-01-01
    geoData: { latitude: 12.9716, longitude: 77.5946 }, // Bengaluru
    geoDataExif: { latitude: 12.9716, longitude: 77.5946 }
  }));

  // 2. Supplemental pattern
  // photo.jpg + photo.jpg.supplemental-metadata.json
  await fs.writeFile(path.join(testDir, 'mountain.png'), pngBuffer);
  await fs.writeFile(path.join(testDir, 'mountain.png.supplemental-metadata.json'), JSON.stringify({
    title: 'mountain.png',
    photoTakenTime: { timestamp: '1680278400' } // 2023-04-01
  }));

  // 3. Truncated pattern
  // A long filename where Google Takeout truncates the JSON filename
  const longName = 'this_is_an_extremely_long_filename_for_a_photo_from_trip_to_goa_2023_very_long.jpg';
  const truncatedJsonName = 'this_is_an_extremely_long_filename_for_a_photo_from_trip_to_goa_2.jpg.json';
  await fs.writeFile(path.join(testDir, longName), jpgBuffer);
  await fs.writeFile(path.join(testDir, truncatedJsonName), JSON.stringify({
    title: longName,
    photoTakenTime: { timestamp: '1688169600' } // 2023-07-01
  }));

  // 4. Counter suffix
  // photo(1).jpg + photo(1).jpg.json or photo.jpg(1).json
  await fs.writeFile(path.join(testDir, 'sunset(1).jpg'), jpgBuffer);
  await fs.writeFile(path.join(testDir, 'sunset.jpg(1).json'), JSON.stringify({
    title: 'sunset(1).jpg',
    photoTakenTime: { timestamp: '1696118400' } // 2023-10-01
  }));

  // 5. Album folders
  const album1Dir = path.join(testDir, 'Trip to Bengaluru');
  const album2Dir = path.join(testDir, 'Photos from 2023'); // Should be categorized as date-organized, not user album
  await fs.mkdir(album1Dir, { recursive: true });
  await fs.mkdir(album2Dir, { recursive: true });

  await fs.writeFile(path.join(album1Dir, 'monument.jpg'), jpgBuffer);
  await fs.writeFile(path.join(album1Dir, 'monument.jpg.json'), JSON.stringify({
    title: 'monument.jpg',
    photoTakenTime: { timestamp: '1673000000' }
  }));

  await fs.writeFile(path.join(album2Dir, 'random.jpg'), jpgBuffer);

  // 6. Live Photo pair
  // IMG_1234.HEIC + IMG_1234.MOV
  await fs.writeFile(path.join(testDir, 'IMG_1234.HEIC'), pngBuffer);
  await fs.writeFile(path.join(testDir, 'IMG_1234.MOV'), dummyBuffer);

  // 7. Duplicate files (exact same content)
  await fs.writeFile(path.join(testDir, 'original_file.jpg'), jpgBuffer);
  await fs.writeFile(path.join(album1Dir, 'duplicate_copy.jpg'), jpgBuffer);

  // 8. Missing dates and missing location (no json, no exif)
  await fs.writeFile(path.join(testDir, 'no_metadata.jpg'), jpgBuffer);

  console.log('Mock Takeout structure created successfully at:', testDir);
}

createMockTakeout().catch(console.error);
