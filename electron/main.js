import { app, BrowserWindow, ipcMain, dialog, shell } from 'electron';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';
import { rm } from 'fs/promises';
import extract from 'extract-zip';
import { runScan } from './scanner/index.js';
import { runRepair } from './scanner/repairEngine.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

let mainWindow = null;
let scanAbortController = null;

function createWindow() {
  const isMac = process.platform === 'darwin';

  mainWindow = new BrowserWindow({
    width: 1100,
    height: 760,
    minWidth: 900,
    minHeight: 600,
    titleBarStyle: isMac ? 'hiddenInset' : 'default',
    titleBarOverlay: !isMac ? {
      color: '#1a1a1a',
      symbolColor: '#999',
      height: 38,
    } : undefined,
    vibrancy: isMac ? 'under-window' : undefined,
    visualEffectState: isMac ? 'active' : undefined,
    backgroundColor: isMac ? '#00000000' : '#0d0d0d',
    trafficLightPosition: isMac ? { x: 16, y: 18 } : undefined,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
    show: false,
  });

  // Graceful show
  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
  });

  // Load from Vite dev server or built files
  if (process.env.VITE_DEV_SERVER_URL) {
    mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL);
    mainWindow.webContents.openDevTools(); // Open DevTools to debug drag and drop
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
  }
}

let currentTempFolder = null;

async function cleanupTempFolder() {
  if (currentTempFolder) {
    try {
      await rm(currentTempFolder, { recursive: true, force: true });
      currentTempFolder = null;
    } catch (err) {
      console.error('Failed to cleanup temp folder:', err);
    }
  }
}

// IPC Handlers
ipcMain.handle('folder:select', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ['openDirectory'],
    title: 'Select your Google Takeout folder',
    buttonLabel: 'Scan This Folder',
  });
  if (result.canceled || result.filePaths.length === 0) return null;
  return result.filePaths[0];
});

ipcMain.handle('scan:start', async (event, folderPath) => {
  scanAbortController = new AbortController();

  const onProgress = (progress) => {
    mainWindow?.webContents.send('scan:progress', progress);
  };

  try {
    // 1. Cleanup any previous temp folders
    await cleanupTempFolder();

    let scanPath = folderPath;

    // 2. Check if folderPath is a zip or array of zip paths
    const isZipFile = (p) => typeof p === 'string' && p.toLowerCase().endsWith('.zip');
    const isZipArray = Array.isArray(folderPath) && folderPath.every(p => isZipFile(p));

    if (isZipFile(folderPath) || isZipArray) {
      const zips = isZipArray ? folderPath : [folderPath];
      
      // Create a unique temporary folder in the user's OS temp dir
      const tempBase = path.join(app.getPath('temp'), `photo-doctor-${Date.now()}`);
      await fs.promises.mkdir(tempBase, { recursive: true });
      currentTempFolder = tempBase;

      for (let i = 0; i < zips.length; i++) {
        const zipPath = zips[i];
        if (scanAbortController.signal.aborted) {
          throw new DOMException('Scan aborted', 'AbortError');
        }

        onProgress({
          phase: 'unzipping',
          current: i + 1,
          total: zips.length,
          message: `Extracting ${path.basename(zipPath)} (${i + 1}/${zips.length})…`,
        });

        // Unzip it locally
        await extract(zipPath, { dir: tempBase });
      }

      scanPath = tempBase;
    }

    const result = await runScan(scanPath, onProgress, scanAbortController.signal);
    // Return both the diagnostic result and the final path used (in case it was unzipped)
    return { success: true, result, scanPath };
  } catch (err) {
    if (err.name === 'AbortError') {
      return { success: false, error: 'Scan cancelled' };
    }
    return { success: false, error: err.message };
  }
});

ipcMain.handle('scan:cancel', async () => {
  if (scanAbortController) {
    scanAbortController.abort();
    scanAbortController = null;
  }
  await cleanupTempFolder();
});

ipcMain.handle('temp:cleanup', async () => {
  await cleanupTempFolder();
});

ipcMain.handle('scan:repair', async (event, { sourcePath, destinationPath, profile }) => {
  scanAbortController = new AbortController();

  const onProgress = (progress) => {
    mainWindow?.webContents.send('repair:progress', progress);
  };

  try {
    const result = await runRepair(sourcePath, destinationPath, profile, onProgress, scanAbortController.signal);
    return { success: true, result };
  } catch (err) {
    if (err.name === 'AbortError') {
      return { success: false, error: 'Repair cancelled' };
    }
    return { success: false, error: err.message };
  }
});

ipcMain.handle('platform:info', () => {
  return {
    platform: process.platform,
    isMac: process.platform === 'darwin',
  };
});

ipcMain.handle('folder:reveal', async (event, folderPath) => {
  if (folderPath.startsWith('http://') || folderPath.startsWith('https://')) {
    await shell.openExternal(folderPath);
  } else {
    await shell.openPath(folderPath);
  }
});

// App lifecycle
app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow();
});

app.on('will-quit', async () => {
  await cleanupTempFolder();
});
