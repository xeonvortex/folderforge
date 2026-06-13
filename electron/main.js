const { app, BrowserWindow, dialog } = require('electron');
const path = require('path');
const http = require('http');

let mainWindow = null;
let expressServer = null;
const PORT = 3791; // unique port for Electron to avoid clashing with web dev

/** Resolve a resource path — works both in dev and when packaged */
function res(...parts) {
  if (app.isPackaged) {
    return path.join(process.resourcesPath, ...parts);
  }
  // Dev: electron/ is next to server/ and client/
  return path.join(__dirname, '..', ...parts);
}

/** Start the bundled Express server with static file serving */
async function startServer() {
  // Point require() at the server inside resources (packaged) or ../server (dev)
  const serverEntry = res('server', 'index.js');
  const clientDist  = res('client-dist');

  // Clear any cached require so a fresh load happens
  delete require.cache[require.resolve(serverEntry)];

  const { startServer: _start } = require(serverEntry);
  expressServer = await _start(PORT, clientDist);
  console.log(`[Electron] Express started on port ${PORT}, serving static from: ${clientDist}`);
}

/** Poll until server responds */
function waitForServer(maxMs = 10000) {
  return new Promise((resolve, reject) => {
    const start = Date.now();
    function check() {
      http.get(`http://127.0.0.1:${PORT}/api/health`, res => {
        res.resume();
        resolve();
      }).on('error', () => {
        if (Date.now() - start > maxMs) {
          reject(new Error('Server did not start in time'));
        } else {
          setTimeout(check, 200);
        }
      });
    }
    check();
  });
}

async function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 860,
    minWidth: 960,
    minHeight: 620,
    title: 'FolderForge',
    backgroundColor: '#07080f',
    show: false,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: false,
    },
  });

  // Hide default menu bar
  mainWindow.setMenuBarVisibility(false);

  try {
    await startServer();
    await waitForServer();
    mainWindow.loadURL(`http://127.0.0.1:${PORT}`);
  } catch (err) {
    dialog.showErrorBox('FolderForge — Startup Error', err.message);
    app.quit();
    return;
  }

  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
    mainWindow.maximize();
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  if (expressServer) {
    expressServer.close();
  }
  app.quit();
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow();
});
