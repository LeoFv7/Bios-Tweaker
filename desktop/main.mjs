import { app, BrowserWindow, ipcMain, session, dialog, protocol, net } from 'electron'
import { execFile } from 'node:child_process'
import { readFile, writeFile } from 'node:fs/promises'
import { promisify } from 'node:util'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

const page = 'app://bios/index.html'
protocol.registerSchemesAsPrivileged([
  {
    scheme: 'app',
    privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true },
  },
])
let window
let scanning
async function inventory() {
  const script = await readFile(join(import.meta.dirname, 'scan.ps1'), 'utf8')
  const ps = join(process.env.SystemRoot, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe')
  const { stdout } = await promisify(execFile)(
    ps,
    ['-NoLogo', '-NoProfile', '-NonInteractive', '-Command', script],
    { windowsHide: true, timeout: 45000, maxBuffer: 1024 * 1024 },
  )
  return JSON.parse(stdout.replace(/^\uFEFF/, ''))
}

function handle(name, fn) {
  ipcMain.handle(name, (event, ...args) => {
    if (
      event.sender !== window.webContents ||
      event.senderFrame !== window.webContents.mainFrame ||
      event.senderFrame.url !== page
    )
      throw Error('Unexpected request origin')
    return fn(...args)
  })
}
async function launch() {
  app.on('second-instance', () => {
    window?.restore()
    window?.focus()
  })
  await app.whenReady()
  protocol.handle('app', (request) => {
    const url = new URL(request.url)
    if (
      url.host !== 'bios' ||
      !/^\/(index\.html|assets\/[a-zA-Z0-9_.-]+\.(js|css|woff2|png))$/.test(url.pathname)
    ) {
      return new Response('Missing resource', { status: 404 })
    }
    return net.fetch(pathToFileURL(join(import.meta.dirname, '../dist', url.pathname)).href)
  })
  session.defaultSession.setPermissionRequestHandler((_wc, _perm, respond) => respond(false))
  session.defaultSession.setPermissionCheckHandler(() => false)
  handle('scan', () => {
    if (process.platform !== 'win32') throw Error('Windows required')
    scanning ??= inventory().finally(() => {
      scanning = undefined
    })
    return scanning
  })
  handle('save', async (name, data) => {
    if (
      !/^bios-(profile|history|snapshot|benchmark|plan)\.json$/.test(name) ||
      typeof data !== 'string' ||
      data.length > 4000000
    )
      throw Error('Invalid export')
    const { filePath, canceled } = await dialog.showSaveDialog(window, {
      defaultPath: name,
      filters: [{ name: 'JSON', extensions: ['json'] }],
    })
    if (canceled) return false
    if (!filePath.toLowerCase().endsWith('.json')) throw Error('Use a JSON filename')
    await writeFile(filePath, data, 'utf8')
    return true
  })
  window = new BrowserWindow({
    title: 'BIOS Tweaker',
    width: 1440,
    height: 960,
    minWidth: 1000,
    minHeight: 700,
    backgroundColor: '#0b0e12',
    autoHideMenuBar: true,
    webPreferences: {
      preload: join(import.meta.dirname, 'preload.cjs'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      webSecurity: true,
      devTools: !app.isPackaged,
    },
  })
  window.removeMenu()
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  window.webContents.on('will-navigate', (event) => event.preventDefault())
  await window.loadURL(page)
}
if (!app.requestSingleInstanceLock()) app.quit()
else
  launch().catch((error) => {
    console.error(error)
    app.exit(1)
  })
