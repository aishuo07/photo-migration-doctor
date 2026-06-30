# Photo Migration Doctor

A native macOS desktop app that fixes broken Google Photos Takeout exports — locally, privately, and for free.

## What does it do?

When you download your photos from Google Photos using Google Takeout, you get a mess:
- All your file dates reset to "today", destroying your timeline
- GPS coordinates and descriptions are stripped into separate `.json` sidecar files
- Live Photos are split into separate image + video files
- Duplicate copies are scattered across multiple folders

**Photo Migration Doctor** reads those JSON sidecars and writes the metadata (dates, GPS, titles) back into your actual photo and video files using ExifTool, then exports a clean, organized library you can import into Apple Photos, Immich, or any other app.

## Key Features

- **Direct ZIP Drop** — Drag Google Takeout `.zip` files directly into the app. No need to unzip first.
- **EXIF Metadata Repair** — Injects GPS coordinates and original timestamps from JSON sidecars back into image EXIF headers
- **File Date Restore** — Fixes filesystem creation/modification dates so timelines sort correctly
- **Smart Duplicate Detection** — SHA-256 content hashing to find identical files across your library
- **Live Photo Matching** — Automatically pairs split HEIC/JPG images with their MOV/MP4 video clips
- **Album Detection** — Recognizes album folder structures from your Takeout export
- **Export Profiles** — Clean Folders (YYYY/MM/Album), Apple Photos (flat), or Self-Hosted (YYYY-MM) structures

## Privacy

**Everything runs 100% offline on your Mac.** Your photos never leave your computer. No cloud uploads, no telemetry, no accounts. The app doesn't even have network access.

## Installation

### Download the .dmg
Download the latest `.dmg` from the [Releases](../../releases) page, open it, and drag Photo Migration Doctor to your Applications folder.

### Build from source
```bash
git clone https://github.com/yourusername/photo-migration-doctor.git
cd photo-migration-doctor
npm install
npm run package
# Your .dmg will be in the release/ directory
```

## Usage

1. **Export from Google Photos** — Go to [takeout.google.com](https://takeout.google.com), select only Google Photos, choose `.zip` format with 50GB file size
2. **Drop into the app** — Drag the downloaded `.zip` files directly into the app window
3. **Review the scan report** — See matched sidecars, missing dates, duplicates, Live Photo pairs, and albums
4. **Configure & repair** — Choose an export profile and destination folder, then hit "Start Repair & Export"
5. **Import your fixed library** — Open the repaired folder in Apple Photos, Immich, or your preferred photo manager

## Tech Stack

- **Electron** — Native macOS desktop app with system vibrancy
- **React** — UI components
- **ExifTool** (via exiftool-vendored) — Metadata read/write engine
- **exifr** — Fast EXIF reading for scan phase
- **Vite** — Build tooling

## Development

```bash
npm install
npm run dev     # Start Vite dev server + Electron
```

## License

All rights reserved. This software is distributed for free but is not open source.
