const { app, BrowserWindow, protocol, net, Menu, shell } = require('electron');
const path = require('path'), { pathToFileURL } = require('url');
protocol.registerSchemesAsPrivileged([{ scheme: 'game', privileges: { standard: true, secure: true, supportFetchAPI: true } }]);
const root = path.join(__dirname, '..', 'app');
app.whenReady().then(() => {
  protocol.handle('game', req => { const file = path.normalize(path.join(root, decodeURIComponent(new URL(req.url).pathname))); return file.startsWith(root + path.sep) ? net.fetch(pathToFileURL(file).toString()) : new Response('Not found', { status: 404 }); });
  if (process.platform !== 'darwin') Menu.setApplicationMenu(null);
  const open = () => {
    const w = new BrowserWindow({ width: 1440, height: 900, minWidth: 960, minHeight: 640, backgroundColor: '#143c42', title: 'Scrap Circuit', webPreferences: { contextIsolation: true, sandbox: true, nodeIntegration: false } });
    w.webContents.on('before-input-event', (e, i) => { if (i.type === 'keyDown' && i.key === 'F11') w.setFullScreen(!w.isFullScreen()); });
    w.webContents.setWindowOpenHandler(({ url }) => { if (url.startsWith('https://')) shell.openExternal(url); return { action: 'deny' }; });
    w.loadURL('game://app/index.html' + (process.env.SCRAP_DEBUG ? '#debug' : '')); return w;
  };
  open(); app.on('activate', () => { if (!BrowserWindow.getAllWindows().length) open(); });
});
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
