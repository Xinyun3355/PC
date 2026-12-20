const { app, BrowserWindow, ipcMain } = require('electron');
const si = require('systeminformation');
const path = require('path');

function createWindow() {
  const win = new BrowserWindow({
    width: 1120, height: 760, minWidth: 860, minHeight: 620,
    backgroundColor: '#0b1020',
    title: 'PC Performance Monitor',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });
  win.loadFile('index.html');
}

ipcMain.handle('get-stats', async () => {
  try {
    const [load, mem, fs, disks, net, osInfo, cpu, graphics, temp] = await Promise.all([
      si.currentLoad(), si.mem(), si.fsSize(), si.diskLayout(),
      si.networkStats(), si.osInfo(), si.cpu(), si.graphics(), si.cpuTemperature()
    ]);
    const interfaces = net.filter(n => n.iface && n.operstate !== 'down');
    return {
      ok: true,
      cpu: { usage: Number(load.currentLoad || 0), cores: load.cpus?.map(c => Number(c.load || 0)) || [] },
      memory: { total: mem.total, used: mem.active || (mem.total - mem.available), available: mem.available },
      disks: fs.map(d => ({ mount: d.mount, fs: d.fs, size: d.size, used: d.used, use: d.use })),
      network: interfaces.map(n => ({ iface: n.iface, rx_sec: n.rx_sec || 0, tx_sec: n.tx_sec || 0 })),
      os: `${osInfo.distro || osInfo.platform} ${osInfo.release || ''}`,
      cpuName: `${cpu.manufacturer || ''} ${cpu.brand || ''}`.trim(),
      gpu: graphics.controllers?.map(g => g.model).filter(Boolean) || [],
      temperature: temp.main || null,
      timestamp: Date.now()
    };
  } catch (e) {
    return { ok: false, error: e.message };
  }
});

app.whenReady().then(() => {
  createWindow();
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
