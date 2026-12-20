const { app, BrowserWindow, ipcMain, dialog } = require('electron');
const path = require('path');
const fs = require('fs');
const si = require('systeminformation');

let mainWindow;
const logFile = path.join(app.getPath('userData'), 'monitor.log');

function log(message) {
  try { fs.appendFileSync(logFile, `[${new Date().toISOString()}] ${message}\n`); } catch (_) {}
}

function safeNumber(value) {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

async function readStats() {
  const tasks = await Promise.allSettled([
    si.currentLoad(),
    si.mem(),
    si.fsSize(),
    si.networkStats(),
    si.osInfo(),
    si.cpu(),
    si.graphics(),
    si.cpuTemperature(),
    si.cpuCurrentSpeed(),
    si.disksIO()
  ]);
  const value = i => tasks[i].status === 'fulfilled' ? tasks[i].value : null;
  const load = value(0) || {};
  const mem = value(1) || {};
  const disks = value(2) || [];
  const network = value(3) || [];
  const os = value(4) || {};
  const cpu = value(5) || {};
  const graphics = value(6) || {};
  const temp = value(7) || {};
  const speed = value(8) || {};
  const io = value(9) || {};

  return {
    ok: true,
    cpu: {
      usage: safeNumber(load.currentLoad),
      cores: (load.cpus || []).map(c => safeNumber(c.load)),
      speed: safeNumber(speed.avg || speed.max),
      temperature: Number.isFinite(Number(temp.main)) ? Number(temp.main) : null
    },
    memory: {
      total: safeNumber(mem.total),
      used: safeNumber(mem.active || (mem.total - mem.available)),
      available: safeNumber(mem.available),
      free: safeNumber(mem.free)
    },
    disks: (disks || []).map(d => ({
      mount: d.mount || d.fs || '磁盘',
      fs: d.fs || '',
      size: safeNumber(d.size),
      used: safeNumber(d.used),
      use: safeNumber(d.use)
    })),
    diskIO: { read: safeNumber(io.rIO_sec), write: safeNumber(io.wIO_sec) },
    network: (network || []).filter(n => n.iface && n.operstate !== 'down').map(n => ({
      iface: n.iface,
      rx: safeNumber(n.rx_sec),
      tx: safeNumber(n.tx_sec)
    })),
    os: `${os.distro || os.platform || 'Windows'} ${os.release || ''}`.trim(),
    cpuName: `${cpu.manufacturer || ''} ${cpu.brand || ''}`.trim(),
    gpu: (graphics.controllers || []).map(g => ({
      model: g.model || '未知显卡',
      vendor: g.vendor || '',
      vram: safeNumber(g.vram)
    })),
    timestamp: Date.now(),
    warnings: tasks.map((t, i) => t.status === 'rejected' ? `模块${i}：${t.reason?.message || '读取失败'}` : null).filter(Boolean)
  };
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1180,
    height: 790,
    minWidth: 900,
    minHeight: 650,
    show: false,
    backgroundColor: '#f3f5f9',
    title: 'PC Performance Monitor',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });

  mainWindow.once('ready-to-show', () => mainWindow.show());
  mainWindow.webContents.on('render-process-gone', (_event, details) => {
    log(`Renderer exited: ${JSON.stringify(details)}`);
  });
  mainWindow.webContents.on('did-fail-load', (_event, code, description) => {
    log(`Page load failed: ${code} ${description}`);
  });
  mainWindow.loadFile(path.join(__dirname, 'index.html')).catch(err => {
    log(`Window load failed: ${err.stack || err}`);
    dialog.showErrorBox('PC Performance Monitor 启动失败', `无法载入程序界面。\n${err.message}\n\n日志：${logFile}`);
  });
  mainWindow.on('closed', () => { mainWindow = null; });
}

ipcMain.handle('get-stats', async () => {
  try { return await readStats(); }
  catch (err) {
    log(`Stats error: ${err.stack || err}`);
    return { ok: false, error: err.message || '读取性能数据失败' };
  }
});

app.whenReady().then(() => {
  app.setAppUserModelId('com.pcmonitor.desktop');
  createWindow();
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
}).catch(err => {
  log(`App startup error: ${err.stack || err}`);
  dialog.showErrorBox('程序启动失败', `${err.message}\n\n日志：${logFile}`);
});

process.on('uncaughtException', err => log(`Uncaught exception: ${err.stack || err}`));
process.on('unhandledRejection', err => log(`Unhandled rejection: ${err?.stack || err}`));

app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
