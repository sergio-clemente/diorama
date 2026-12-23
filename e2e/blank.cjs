const { app, BrowserWindow } = require('electron')
app.setPath('userData', require('node:path').join(require('node:os').tmpdir(), `diorama-sheet-${process.pid}`))
app.whenReady().then(() => { const w = new BrowserWindow({ x: -6000, y: 0, width: 1800, height: 1200, focusable: false, skipTaskbar: true, show: false }); w.loadURL('about:blank'); w.showInactive() })
