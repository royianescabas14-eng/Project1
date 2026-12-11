import {
  app,
  BrowserWindow,
  dialog,
  globalShortcut,
  ipcMain,
  Menu,
  nativeImage,
  protocol,
  screen,
  shell,
  Tray
} from 'electron'
import { join, normalize } from 'node:path'
import { createReadStream, existsSync, promises as fs, readFileSync } from 'node:fs'
import { Readable } from 'node:stream'
import { createHash, randomUUID } from 'node:crypto'

const isDev = !app.isPackaged && !!process.env['ELECTRON_RENDERER_URL']

app.setName('Digital Notebook')

// ---------------------------------------------------------------------------
// constants & helpers
// ---------------------------------------------------------------------------

const MIME: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  webp: 'image/webp',
  avif: 'image/avif',
  bmp: 'image/bmp',
  svg: 'image/svg+xml',
  mp4: 'video/mp4',
  webm: 'video/webm',
  ogv: 'video/ogg',
  mov: 'video/quicktime',
  m4v: 'video/x-m4v',
  mkv: 'video/x-matroska',
  mp3: 'audio/mpeg',
  wav: 'audio/wav',
  ogg: 'audio/ogg',
  m4a: 'audio/mp4',
  pdf: 'application/pdf'
}

const ALLOWED_ASSET = new Set(Object.keys(MIME))
const ID_RE = /^[A-Za-z0-9_-]{1,64}$/
const ASSET_RE = /^[A-Za-z0-9._-]{1,140}$/

const dataRoot = (): string => join(app.getPath('userData'), 'notebooks')
const backupsRoot = (): string => join(app.getPath('userData'), 'backups')
const notebookDir = (id: string): string => join(dataRoot(), id)
const notebookFile = (id: string): string => join(notebookDir(id), 'notebook.json')
const assetsDir = (id: string): string => join(notebookDir(id), 'assets')

function extOf(name: string): string {
  const i = name.lastIndexOf('.')
  return i >= 0 ? name.slice(i + 1).toLowerCase() : ''
}

function assertId(id: string): string {
  if (!ID_RE.test(id)) throw new Error('Invalid notebook id')
  return id
}

async function ensureDirs(): Promise<void> {
  await fs.mkdir(dataRoot(), { recursive: true })
  await fs.mkdir(backupsRoot(), { recursive: true })
}

async function readJson<T>(file: string): Promise<T> {
  return JSON.parse(await fs.readFile(file, 'utf8')) as T
}

async function writeAtomic(file: string, data: string): Promise<void> {
  const tmp = `${file}.${process.pid}.${Date.now()}.tmp`
  await fs.writeFile(tmp, data, 'utf8')
  try {
    await fs.rename(tmp, file)
  } catch {
    await fs.rm(file, { force: true })
    await fs.rename(tmp, file)
  }
}

let lastBackupAt = 0
async function backupNotebook(id: string): Promise<void> {
  const now = Date.now()
  if (now - lastBackupAt < 90_000) return
  try {
    const src = notebookFile(id)
    const stamp = new Date(now).toISOString().replace(/[:.]/g, '-')
    const dir = join(backupsRoot(), id)
    await fs.mkdir(dir, { recursive: true })
    await fs.copyFile(src, join(dir, `${stamp}.json`))
    lastBackupAt = now
    const files = (await fs.readdir(dir)).filter((f) => f.endsWith('.json')).sort()
    for (const old of files.slice(0, Math.max(0, files.length - 20))) {
      await fs.rm(join(dir, old), { force: true })
    }
  } catch {
    /* best effort */
  }
}

// ---------------------------------------------------------------------------
// custom protocol: nb://<notebookId>/<assetName>
// ---------------------------------------------------------------------------

protocol.registerSchemesAsPrivileged([
  {
    scheme: 'nb',
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      stream: true,
      bypassCSP: false
    }
  }
])

function registerProtocol(): void {
  protocol.handle('nb', async (request) => {
    try {
      const url = new URL(request.url)
      const id = url.hostname
      const name = decodeURIComponent(url.pathname.replace(/^\/+/, ''))
      if (!ID_RE.test(id) || !ASSET_RE.test(name) || !ALLOWED_ASSET.has(extOf(name))) {
        return new Response('Bad request', { status: 400 })
      }
      const file = normalize(join(assetsDir(id), name))
      const expected = normalize(join(assetsDir(id), ''))
      if (!file.startsWith(expected)) return new Response('Bad request', { status: 400 })
      if (!existsSync(file)) return new Response('Not found', { status: 404 })

      const stat = await fs.stat(file)
      const type = MIME[extOf(name)] ?? 'application/octet-stream'
      const range = request.headers.get('Range')
      if (range) {
        const m = /bytes=(\d*)-(\d*)/.exec(range)
        if (m) {
          let start = m[1] ? parseInt(m[1], 10) : 0
          let end = m[2] ? parseInt(m[2], 10) : stat.size - 1
          if (Number.isNaN(start) || Number.isNaN(end)) {
            start = 0
            end = stat.size - 1
          }
          end = Math.min(end, stat.size - 1)
          if (start > end) return new Response(null, { status: 416 })
          const stream = createReadStream(file, { start, end })
          return new Response(Readable.toWeb(stream) as unknown as ReadableStream, {
            status: 206,
            headers: {
              'Content-Type': type,
              'Content-Length': String(end - start + 1),
              'Content-Range': `bytes ${start}-${end}/${stat.size}`,
              'Accept-Ranges': 'bytes',
              'Cache-Control': 'no-store'
            }
          })
        }
      }
      const stream = createReadStream(file)
      return new Response(Readable.toWeb(stream) as unknown as ReadableStream, {
        status: 200,
        headers: {
          'Content-Type': type,
          'Content-Length': String(stat.size),
          'Accept-Ranges': 'bytes',
          'Cache-Control': 'no-store'
        }
      })
    } catch {
      return new Response('Not found', { status: 404 })
    }
  })
}

// ---------------------------------------------------------------------------
// window
// ---------------------------------------------------------------------------

let win: BrowserWindow | null = null
let tray: Tray | null = null
let quitting = false
let alwaysOnTop = true
let clickThrough = false
let collapsed = false
let expandedHeight = 640

interface SavedBounds {
  x?: number
  y?: number
  width: number
  height: number
  alwaysOnTop?: boolean
  opacity?: number
}

const statePath = (): string => join(app.getPath('userData'), 'window-state.json')

function loadBounds(): SavedBounds {
  try {
    const parsed = JSON.parse(readFileSync(statePath(), 'utf8')) as SavedBounds
    if (typeof parsed.width === 'number' && typeof parsed.height === 'number') return parsed
  } catch {
    /* first run */
  }
  return { width: 980, height: 680, alwaysOnTop: true, opacity: 1 }
}

let saveTimer: NodeJS.Timeout | null = null
function scheduleSaveBounds(): void {
  if (!win || win.isDestroyed()) return
  if (saveTimer) clearTimeout(saveTimer)
  saveTimer = setTimeout(() => {
    if (!win || win.isDestroyed() || collapsed) return
    const b = win.getBounds()
    const payload: SavedBounds = {
      ...b,
      alwaysOnTop,
      opacity: win.getOpacity()
    }
    fs.writeFile(statePath(), JSON.stringify(payload)).catch(() => undefined)
  }, 400)
}

function visibleBounds(b: SavedBounds): Electron.Rectangle {
  const displays = screen.getAllDisplays()
  const onScreen = displays.some((d) => {
    const w = d.workArea
    return (
      typeof b.x === 'number' &&
      typeof b.y === 'number' &&
      b.x + b.width > w.x + 40 &&
      b.x < w.x + w.width - 40 &&
      b.y + b.height > w.y &&
      b.y < w.y + w.height - 40
    )
  })
  const width = Math.min(b.width, 1600)
  const height = Math.min(b.height, 1200)
  if (onScreen) return { x: b.x!, y: b.y!, width, height }
  const area = screen.getPrimaryDisplay().workArea
  return {
    width: Math.min(width, area.width - 80),
    height: Math.min(height, area.height - 80),
    x: area.x + area.width - Math.min(width, area.width - 80) - 48,
    y: area.y + 48
  }
}

function pushState(): void {
  if (!win || win.isDestroyed()) return
  win.webContents.send('win:state', { alwaysOnTop, clickThrough, collapsed })
}

function setClickThrough(value: boolean): void {
  if (!win || win.isDestroyed()) return
  clickThrough = value
  win.setIgnoreMouseEvents(value, { forward: true })
  pushState()
}

function toggleVisibility(): void {
  if (!win || win.isDestroyed()) return
  // Hide whenever the overlay is on screen and either focused or pinned above
  // everything. If it is unpinned and buried behind other apps, surface it instead.
  if (win.isVisible() && (win.isFocused() || alwaysOnTop)) {
    win.hide()
  } else {
    win.show()
    win.focus()
  }
}

function setCollapsed(value: boolean): void {
  if (!win || win.isDestroyed()) return
  if (value && !collapsed) {
    const b = win.getBounds()
    expandedHeight = b.height
    win.setMinimumSize(320, 46)
    win.setResizable(false)
    win.setBounds({ x: b.x, y: b.y, width: b.width, height: 46 }, false)
    collapsed = true
  } else if (!value && collapsed) {
    win.setResizable(true)
    win.setMinimumSize(360, 260)
    const b = win.getBounds()
    win.setBounds({ x: b.x, y: b.y, width: b.width, height: Math.max(260, expandedHeight) }, false)
    collapsed = false
  }
  pushState()
}

function createWindow(): void {
  const saved = loadBounds()
  alwaysOnTop = saved.alwaysOnTop !== false
  const bounds = visibleBounds(saved)

  win = new BrowserWindow({
    x: bounds.x,
    y: bounds.y,
    width: bounds.width,
    height: bounds.height,
    minWidth: 360,
    minHeight: 260,
    show: false,
    frame: false,
    backgroundColor: '#11141a',
    roundedCorners: true,
    hasShadow: true,
    resizable: true,
    maximizable: true,
    fullscreenable: false,
    skipTaskbar: false,
    title: 'Digital Notebook',
    icon: join(app.getAppPath(), 'resources', 'icon.png'),
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: false,
      contextIsolation: true,
      nodeIntegration: false,
      spellcheck: true
    }
  })

  win.setAlwaysOnTop(alwaysOnTop, 'screen-saver')
  win.setOpacity(typeof saved.opacity === 'number' ? saved.opacity : 1)
  Menu.setApplicationMenu(null)

  win.once('ready-to-show', () => {
    win?.show()
  })

  win.on('move', scheduleSaveBounds)
  win.on('resize', scheduleSaveBounds)
  win.on('show', refreshTray)
  win.on('hide', refreshTray)
  win.on('close', (event) => {
    if (!quitting) {
      event.preventDefault()
      win?.hide()
    }
  })
  win.on('closed', () => {
    win = null
  })

  if (isDev && process.env['ELECTRON_RENDERER_URL']) {
    void win.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    void win.loadFile(join(__dirname, '../renderer/index.html'))
  }

  if (isDev) {
    win.webContents.on('console-message', (...args: unknown[]) => {
      const details = args[1] as { level?: string; message?: string } | string
      if (details && typeof details === 'object') {
        console.log(`[renderer:${details.level ?? 'log'}]`, details.message ?? '')
      } else {
        console.log('[renderer]', args[1], args[2] ?? '')
      }
    })
    win.webContents.on('render-process-gone', (_event, details) => {
      console.error('[renderer gone]', details.reason)
    })
  }

  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/i.test(url)) void shell.openExternal(url)
    return { action: 'deny' }
  })
}

// ---------------------------------------------------------------------------
// tray
// ---------------------------------------------------------------------------

function buildTrayMenu(): Menu {
  return Menu.buildFromTemplate([
    {
      label: win?.isVisible() ? 'Hide notebook' : 'Show notebook',
      click: () => toggleVisibility()
    },
    { type: 'separator' },
    {
      label: 'Always on top',
      type: 'checkbox',
      checked: alwaysOnTop,
      click: () => {
        alwaysOnTop = !alwaysOnTop
        win?.setAlwaysOnTop(alwaysOnTop, 'screen-saver')
        pushState()
        refreshTray()
      }
    },
    {
      label: 'Click-through',
      type: 'checkbox',
      checked: clickThrough,
      click: () => {
        setClickThrough(!clickThrough)
        refreshTray()
      }
    },
    { type: 'separator' },
    {
      label: 'Open notebook',
      click: () => {
        win?.show()
        win?.focus()
      }
    },
    {
      label: 'Settings folder',
      click: () => {
        void shell.openPath(app.getPath('userData'))
      }
    },
    { type: 'separator' },
    {
      label: 'Quit',
      click: () => {
        quitting = true
        app.quit()
      }
    }
  ])
}

function refreshTray(): void {
  if (tray) tray.setContextMenu(buildTrayMenu())
}

function createTray(): void {
  const iconPath = join(app.getAppPath(), 'resources', 'icon.png')
  let image = nativeImage.createFromPath(iconPath)
  if (!image.isEmpty()) image = image.resize({ width: 16, height: 16 })
  tray = new Tray(image)
  tray.setToolTip('Digital Notebook')
  tray.setContextMenu(buildTrayMenu())
  tray.on('click', () => toggleVisibility())
}

// ---------------------------------------------------------------------------
// IPC
// ---------------------------------------------------------------------------

interface NotebookMeta {
  id: string
  name: string
  updatedAt: number
  pageCount: number
}

function registerIpc(): void {
  ipcMain.handle('nb:list', async (): Promise<NotebookMeta[]> => {
    await ensureDirs()
    const entries = await fs.readdir(dataRoot(), { withFileTypes: true })
    const out: NotebookMeta[] = []
    for (const entry of entries) {
      if (!entry.isDirectory() || !ID_RE.test(entry.name)) continue
      try {
        const data = await readJson<{
          name?: string
          updatedAt?: number
          pages?: unknown[]
        }>(notebookFile(entry.name))
        out.push({
          id: entry.name,
          name: data.name || 'Untitled',
          updatedAt: data.updatedAt || 0,
          pageCount: Array.isArray(data.pages) ? data.pages.length : 0
        })
      } catch {
        /* skip broken */
      }
    }
    return out.sort((a, b) => b.updatedAt - a.updatedAt)
  })

  ipcMain.handle('nb:create', async (_e, name: string) => {
    await ensureDirs()
    const id = randomUUID().replace(/-/g, '').slice(0, 16)
    const now = Date.now()
    const pageId = randomUUID().replace(/-/g, '').slice(0, 16)
    const notebook = {
      version: 1,
      id,
      name: (name || 'Untitled notebook').slice(0, 80),
      createdAt: now,
      updatedAt: now,
      pages: [{ id: pageId, name: 'Page 1', blocks: [] }]
    }
    await fs.mkdir(assetsDir(id), { recursive: true })
    await writeAtomic(notebookFile(id), JSON.stringify(notebook))
    return notebook
  })

  ipcMain.handle('nb:load', async (_e, id: string) => {
    assertId(id)
    return readJson(notebookFile(id))
  })

  ipcMain.handle('nb:save', async (_e, id: string, data: unknown) => {
    assertId(id)
    await ensureDirs()
    await fs.mkdir(assetsDir(id), { recursive: true })
    if (existsSync(notebookFile(id))) await backupNotebook(id)
    await writeAtomic(notebookFile(id), JSON.stringify(data))
    return true
  })

  ipcMain.handle('nb:rename', async (_e, id: string, name: string) => {
    assertId(id)
    const nb = await readJson<Record<string, unknown>>(notebookFile(id))
    nb.name = (name || 'Untitled').slice(0, 80)
    nb.updatedAt = Date.now()
    await writeAtomic(notebookFile(id), JSON.stringify(nb))
    return true
  })

  ipcMain.handle('nb:remove', async (_e, id: string) => {
    assertId(id)
    await shell.trashItem(notebookDir(id))
    return true
  })

  ipcMain.handle('assets:pick', async (_e, kind: 'image' | 'video' | 'any') => {
    const filters =
      kind === 'image'
        ? [{ name: 'Images', extensions: ['png', 'jpg', 'jpeg', 'gif', 'webp', 'avif', 'bmp'] }]
        : kind === 'video'
          ? [{ name: 'Video', extensions: ['mp4', 'webm', 'mov', 'm4v', 'mkv', 'ogv'] }]
          : [{ name: 'Media', extensions: [...ALLOWED_ASSET] }]
    const result = await dialog.showOpenDialog(win!, {
      properties: ['openFile', 'multiSelections'],
      filters
    })
    if (result.canceled) return []
    return result.filePaths
  })

  ipcMain.handle('assets:importPath', async (_e, id: string, sourcePath: string) => {
    assertId(id)
    const name = extOf(sourcePath)
    if (!ALLOWED_ASSET.has(name)) throw new Error('Unsupported file type')
    const buf = await fs.readFile(sourcePath)
    return saveAsset(id, buf, name)
  })

  ipcMain.handle('assets:importBuffer', async (_e, id: string, bytes: ArrayBuffer, ext: string) => {
    assertId(id)
    const clean = String(ext || 'png').toLowerCase().replace(/[^a-z0-9]/g, '')
    if (!ALLOWED_ASSET.has(clean)) throw new Error('Unsupported file type')
    return saveAsset(id, Buffer.from(bytes), clean)
  })

  ipcMain.handle('win:opacity', (_e, value: number) => {
    if (!win) return
    win.setOpacity(Math.min(1, Math.max(0.35, value)))
    scheduleSaveBounds()
  })

  ipcMain.handle('win:ontop', (_e, value: boolean) => {
    alwaysOnTop = !!value
    win?.setAlwaysOnTop(alwaysOnTop, 'screen-saver')
    pushState()
    refreshTray()
  })

  ipcMain.handle('win:clickthrough', (_e, value: boolean) => {
    setClickThrough(!!value)
    refreshTray()
  })

  ipcMain.handle('win:collapse', (_e, value: boolean) => {
    setCollapsed(!!value)
  })

  ipcMain.handle('win:bg', (_e, color: string) => {
    if (/^#[0-9a-fA-F]{6}$/.test(color)) win?.setBackgroundColor(color)
  })

  ipcMain.handle('win:hide', () => win?.hide())

  ipcMain.handle('win:state', () => ({ alwaysOnTop, clickThrough, collapsed }))

  ipcMain.handle('app:openExternal', (_e, url: string) => {
    if (/^https?:/i.test(url)) return shell.openExternal(url)
    return undefined
  })
}

async function saveAsset(id: string, body: Buffer, ext: string): Promise<string> {
  await fs.mkdir(assetsDir(id), { recursive: true })
  const hash = createHash('sha1').update(body).digest('hex').slice(0, 20)
  const name = `${hash}.${ext}`
  const dest = join(assetsDir(id), name)
  try {
    await fs.access(dest)
  } catch {
    await fs.writeFile(dest, body)
  }
  return name
}

// ---------------------------------------------------------------------------
// lifecycle
// ---------------------------------------------------------------------------

const gotLock = app.requestSingleInstanceLock()
if (!gotLock) {
  app.quit()
} else {
  app.on('second-instance', () => {
    if (win && !win.isDestroyed()) {
      win.show()
      win.focus()
    }
  })

  app.whenReady().then(async () => {
    app.setAppUserModelId('com.digitalnotebook.app')
    await ensureDirs()
    registerProtocol()
    registerIpc()
    createWindow()
    createTray()

    const shortcuts: Array<[string, () => void]> = [
      [
        'CommandOrControl+Alt+N',
        () => {
          toggleVisibility()
        }
      ],
      [
        'CommandOrControl+Alt+L',
        () => {
          setClickThrough(!clickThrough)
          refreshTray()
        }
      ]
    ]
    for (const [accel, handler] of shortcuts) {
      try {
        globalShortcut.register(accel, handler)
      } catch (error) {
        console.warn('Failed to register shortcut', accel, error)
      }
    }

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow()
    })
  })

  app.on('window-all-closed', () => {
    if (quitting) app.quit()
  })

  app.on('before-quit', () => {
    quitting = true
  })

  app.on('will-quit', () => {
    globalShortcut.unregisterAll()
  })
}
