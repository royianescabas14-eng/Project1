import { create } from 'zustand'
import { nanoid } from 'nanoid'
import type {
  Block,
  BlockBase,
  DrawBg,
  DrawBlockData,
  GraphBlockData,
  GraphChart,
  ImageBlockData,
  Notebook,
  NotebookMeta,
  Page,
  PenTool,
  TextBlockData,
  ToolState,
  VideoBlockData,
  View,
  WinState
} from './types'
import { GRAPH_COLORS } from './types'

const uid = (): string => nanoid(12)

const clamp = (v: number, min: number, max: number): number => Math.min(max, Math.max(min, v))

const DEFAULT_TOOL: ToolState = {
  tool: 'pen',
  color: '#e8eaed',
  size: 3,
  bg: 'dots'
}

const DEFAULT_EXPRS = ['sin(x)', 'x^2/6 - 3']

export type BlockPatch = Partial<Omit<TextBlockData, 'id' | 'type'>> &
  Partial<Omit<DrawBlockData, 'id' | 'type'>> &
  Partial<Omit<ImageBlockData, 'id' | 'type'>> &
  Partial<Omit<VideoBlockData, 'id' | 'type'>> &
  Partial<Omit<GraphBlockData, 'id' | 'type'>>

function withPage(nb: Notebook, pageId: string, fn: (page: Page) => Page): Notebook {
  return {
    ...nb,
    updatedAt: Date.now(),
    pages: nb.pages.map((p) => (p.id === pageId ? fn(p) : p))
  }
}

function maxZ(blocks: Block[]): number {
  return blocks.reduce((m, b) => Math.max(m, b.z), 0)
}

function saveView(pageId: string, view: View): void {
  try {
    localStorage.setItem(`nb:view:${pageId}`, JSON.stringify(view))
  } catch {
    /* storage full or unavailable — not critical */
  }
}

function readView(pageId: string): View | null {
  try {
    const raw = localStorage.getItem(`nb:view:${pageId}`)
    if (!raw) return null
    const v = JSON.parse(raw) as Partial<View>
    if (typeof v.x === 'number' && typeof v.y === 'number' && typeof v.zoom === 'number') {
      return { x: v.x, y: v.y, zoom: v.zoom }
    }
  } catch {
    /* ignore corrupt entry */
  }
  return null
}

function baseBlock(type: Block['type'], x: number, y: number, w: number, h: number, z: number): BlockBase {
  return { id: uid(), type, x, y, w, h, z }
}

interface Store {
  ready: boolean
  notebooks: NotebookMeta[]
  notebook: Notebook | null
  pageId: string
  view: View
  viewport: { w: number; h: number }
  selectedId: string | null
  tool: ToolState
  theme: 'dark' | 'light'
  winState: WinState
  past: Notebook[]
  future: Notebook[]
  saving: 'idle' | 'saving' | 'saved' | 'error'
  paletteOpen: boolean
  graphEditId: string | null
  pendingFocus: string | null

  init: () => Promise<void>
  openNotebook: (id: string) => Promise<void>
  createNotebook: (name?: string) => Promise<void>
  renameNotebook: (name: string) => Promise<void>
  deleteNotebook: (id: string) => Promise<void>

  setPage: (id: string) => void
  addPage: () => void
  renamePage: (id: string, name: string) => void
  deletePage: (id: string) => void

  addTextAt: (x: number, y: number) => string
  addDrawAt: (x: number, y: number) => string
  addGraphAt: (x: number, y: number) => string
  addImageAsset: (asset: string, x: number, y: number, w?: number, h?: number) => string
  addVideoAt: (x: number, y: number, data: { asset?: string; url?: string }) => string
  addBlock: (block: Block) => void
  addBlockSilent: (block: Block) => void
  updateBlock: (id: string, patch: BlockPatch, opts?: { history?: boolean }) => void
  removeBlock: (id: string) => void
  duplicateBlock: (id: string) => void
  resizeBlock: (id: string, x: number, y: number, w: number, h: number) => void
  bringToFront: (id: string) => void
  clearBlocks: () => void
  select: (id: string | null) => void

  setView: (v: View | ((v: View) => View)) => void
  setViewport: (size: { w: number; h: number }) => void
  zoomBy: (factor: number, cx?: number, cy?: number) => void
  fitPage: () => void
  centerOnBlock: (id: string) => void

  setTool: (patch: Partial<ToolState>) => void
  setTheme: (theme: 'dark' | 'light') => void
  setWinState: (state: WinState) => void
  setSaving: (s: 'idle' | 'saving' | 'saved' | 'error') => void
  setPalette: (open: boolean) => void
  setGraphEdit: (id: string | null) => void
  setPendingFocus: (id: string | null) => void

  pushHistory: () => void
  undo: () => void
  redo: () => void
}

export const useStore = create<Store>((set, get) => ({
  ready: false,
  notebooks: [],
  notebook: null,
  pageId: '',
  view: { x: 0, y: 0, zoom: 1 },
  viewport: { w: 800, h: 600 },
  selectedId: null,
  tool: (() => {
    try {
      const saved = JSON.parse(localStorage.getItem('nb:tool') || 'null') as Partial<ToolState> | null
      return saved ? { ...DEFAULT_TOOL, ...saved } : { ...DEFAULT_TOOL }
    } catch {
      return { ...DEFAULT_TOOL }
    }
  })(),
  theme: (localStorage.getItem('nb:theme') === 'light' ? 'light' : 'dark') as 'dark' | 'light',
  winState: { alwaysOnTop: true, clickThrough: false, collapsed: false },
  past: [],
  future: [],
  saving: 'idle',
  paletteOpen: false,
  graphEditId: null,
  pendingFocus: null,

  init: async () => {
    let notebooks = await window.api.nb.list()
    if (!notebooks.length) {
      await window.api.nb.create('My Notebook')
      notebooks = await window.api.nb.list()
    }
    const last = localStorage.getItem('nb:last')
    const target = notebooks.find((n) => n.id === last)?.id ?? notebooks[0].id
    set({ notebooks })
    await get().openNotebook(target)
    set({ ready: true })
  },

  openNotebook: async (id) => {
    const notebook = await window.api.nb.load(id)
    localStorage.setItem('nb:last', id)
    const lastPage = localStorage.getItem(`nb:lastpage:${id}`)
    const pageId = notebook.pages.find((p) => p.id === lastPage)?.id ?? notebook.pages[0]?.id ?? ''
    set({
      notebook,
      pageId,
      selectedId: null,
      view: readView(pageId) ?? { x: 0, y: 0, zoom: 1 },
      past: [],
      future: [],
      saving: 'saved'
    })
    const list = await window.api.nb.list()
    set({ notebooks: list })
  },

  createNotebook: async (name) => {
    const nb = await window.api.nb.create(name || 'Untitled notebook')
    const list = await window.api.nb.list()
    set({ notebooks: list })
    await get().openNotebook(nb.id)
  },

  renameNotebook: async (name) => {
    const nb = get().notebook
    if (!nb) return
    await window.api.nb.rename(nb.id, name)
    set({ notebook: { ...nb, name } })
    set({ notebooks: await window.api.nb.list() })
  },

  deleteNotebook: async (id) => {
    await window.api.nb.remove(id)
    let list = await window.api.nb.list()
    if (!list.length) {
      await window.api.nb.create('My Notebook')
      list = await window.api.nb.list()
    }
    set({ notebooks: list })
    if (get().notebook?.id === id) {
      await get().openNotebook(list[0].id)
    }
  },

  setPage: (id) => {
    const { notebook, pageId, view } = get()
    if (!notebook) return
    if (id === pageId) {
      set({ selectedId: null })
      return
    }
    if (pageId) saveView(pageId, view)
    localStorage.setItem(`nb:lastpage:${notebook.id}`, id)
    set({
      pageId: id,
      selectedId: null,
      view: readView(id) ?? { x: 0, y: 0, zoom: 1 }
    })
  },

  addPage: () => {
    const nb = get().notebook
    if (!nb) return
    get().pushHistory()
    if (get().pageId) saveView(get().pageId, get().view)
    const page: Page = { id: uid(), name: `Page ${nb.pages.length + 1}`, blocks: [] }
    localStorage.setItem(`nb:lastpage:${nb.id}`, page.id)
    set({
      notebook: { ...nb, updatedAt: Date.now(), pages: [...nb.pages, page] },
      pageId: page.id,
      selectedId: null,
      view: { x: 0, y: 0, zoom: 1 }
    })
  },

  renamePage: (id, name) => {
    const nb = get().notebook
    if (!nb) return
    get().pushHistory()
    set({
      notebook: {
        ...nb,
        updatedAt: Date.now(),
        pages: nb.pages.map((p) => (p.id === id ? { ...p, name } : p))
      }
    })
  },

  deletePage: (id) => {
    const nb = get().notebook
    if (!nb || nb.pages.length <= 1) return
    get().pushHistory()
    const pages = nb.pages.filter((p) => p.id !== id)
    try {
      localStorage.removeItem(`nb:view:${id}`)
    } catch {
      /* ignore */
    }
    if (get().pageId === id) {
      localStorage.setItem(`nb:lastpage:${nb.id}`, pages[0].id)
    }
    set({
      notebook: { ...nb, updatedAt: Date.now(), pages },
      pageId: get().pageId === id ? pages[0].id : get().pageId,
      selectedId: null,
      view: get().pageId === id ? readView(pages[0].id) ?? { x: 0, y: 0, zoom: 1 } : get().view
    })
  },

  addTextAt: (x, y) => {
    const nb = get().notebook
    if (!nb) return ''
    get().pushHistory()
    const page = nb.pages.find((p) => p.id === get().pageId)
    const block: TextBlockData = {
      ...baseBlock('text', Math.round(x), Math.round(y), 380, 150, maxZ(page?.blocks ?? []) + 1),
      type: 'text',
      html: ''
    }
    get().addBlockSilent(block)
    set({ pendingFocus: block.id })
    return block.id
  },

  addDrawAt: (x, y) => {
    const nb = get().notebook
    if (!nb) return ''
    get().pushHistory()
    const page = nb.pages.find((p) => p.id === get().pageId)
    const block: DrawBlockData = {
      ...baseBlock('draw', Math.round(x), Math.round(y), 480, 340, maxZ(page?.blocks ?? []) + 1),
      type: 'draw',
      strokes: [],
      bg: get().tool.bg
    }
    get().addBlockSilent(block)
    return block.id
  },

  addGraphAt: (x, y) => {
    const nb = get().notebook
    if (!nb) return ''
    get().pushHistory()
    const page = nb.pages.find((p) => p.id === get().pageId)
    const block: GraphBlockData = {
      ...baseBlock('graph', Math.round(x), Math.round(y), 480, 340, maxZ(page?.blocks ?? []) + 1),
      type: 'graph',
      mode: 'function',
      functions: DEFAULT_EXPRS.map((expr, i) => ({ expr, color: GRAPH_COLORS[i % GRAPH_COLORS.length] })),
      xMin: -10,
      xMax: 10,
      chart: { kind: 'bar', rows: [['Apples', '12'], ['Pears', '8'], ['Plums', '15']] }
    }
    get().addBlockSilent(block)
    return block.id
  },

  addImageAsset: (asset, x, y, w = 360, h = 240) => {
    const nb = get().notebook
    if (!nb) return ''
    get().pushHistory()
    const page = nb.pages.find((p) => p.id === get().pageId)
    const block: ImageBlockData = {
      ...baseBlock('image', Math.round(x), Math.round(y), w, h, maxZ(page?.blocks ?? []) + 1),
      type: 'image',
      asset
    }
    get().addBlockSilent(block)
    return block.id
  },

  addVideoAt: (x, y, data) => {
    const nb = get().notebook
    if (!nb) return ''
    get().pushHistory()
    const page = nb.pages.find((p) => p.id === get().pageId)
    const block: VideoBlockData = {
      ...baseBlock('video', Math.round(x), Math.round(y), 480, 300, maxZ(page?.blocks ?? []) + 1),
      type: 'video',
      ...data
    }
    get().addBlockSilent(block)
    return block.id
  },

  addBlock: (block) => get().addBlockSilent(block),

  addBlockSilent: (block) => {
    const nb = get().notebook
    if (!nb) return
    set({
      notebook: withPage(nb, get().pageId, (p) => ({ ...p, blocks: [...p.blocks, block] })),
      selectedId: block.id
    })
  },

  updateBlock: (id, patch, opts) => {
    const nb = get().notebook
    if (!nb) return
    if (opts?.history) get().pushHistory()
    set({
      notebook: withPage(nb, get().pageId, (p) => ({
        ...p,
        blocks: p.blocks.map((b) => (b.id === id ? ({ ...b, ...patch } as Block) : b))
      }))
    })
  },

  removeBlock: (id) => {
    const nb = get().notebook
    if (!nb) return
    get().pushHistory()
    set({
      notebook: withPage(nb, get().pageId, (p) => ({ ...p, blocks: p.blocks.filter((b) => b.id !== id) })),
      selectedId: null
    })
  },

  duplicateBlock: (id) => {
    const nb = get().notebook
    if (!nb) return
    const page = nb.pages.find((p) => p.id === get().pageId)
    if (!page) return
    const orig = page.blocks.find((b) => b.id === id)
    if (!orig) return
    get().pushHistory()
    const copy = {
      ...structuredClone(orig),
      id: uid(),
      x: orig.x + 28,
      y: orig.y + 28,
      z: maxZ(page.blocks) + 1
    } as Block
    get().addBlockSilent(copy)
  },

  resizeBlock: (id, x, y, w, h) => {
    const nb = get().notebook
    if (!nb) return
    set({
      notebook: withPage(nb, get().pageId, (p) => ({
        ...p,
        blocks: p.blocks.map((b) => {
          if (b.id !== id) return b
          if (b.type === 'draw') {
            const sx = w / b.w
            const sy = h / b.h
            const scaled: DrawBlockData = {
              ...b,
              x,
              y,
              w,
              h,
              strokes: b.strokes.map((s) => ({
                ...s,
                points: s.points.map(([px, py, pr]) => [px * sx, py * sy, pr])
              }))
            }
            return scaled
          }
          if (b.type === 'text') {
            return { ...b, x, y, w, h }
          }
          return { ...b, x, y, w, h }
        })
      }))
    })
  },

  bringToFront: (id) => {
    const nb = get().notebook
    if (!nb) return
    const page = nb.pages.find((p) => p.id === get().pageId)
    if (!page) return
    const block = page.blocks.find((b) => b.id === id)
    if (!block) return
    const top = maxZ(page.blocks)
    if (block.z === top) return
    set({
      notebook: withPage(nb, get().pageId, (p) => ({
        ...p,
        blocks: p.blocks.map((b) => (b.id === id ? { ...b, z: top + 1 } : b))
      }))
    })
  },

  clearBlocks: () => {
    const nb = get().notebook
    if (!nb) return
    get().pushHistory()
    set({
      notebook: withPage(nb, get().pageId, (p) => ({ ...p, blocks: [] })),
      selectedId: null
    })
  },

  select: (id) => set({ selectedId: id }),

  setView: (v) =>
    set((s) => ({ view: typeof v === 'function' ? v(s.view) : v })),

  setViewport: (size) => set({ viewport: size }),

  zoomBy: (factor, cx, cy) => {
    const { view, viewport } = get()
    const zoom = clamp(view.zoom * factor, 0.12, 5)
    const px = cx ?? viewport.w / 2
    const py = cy ?? viewport.h / 2
    const k = zoom / view.zoom
    set({ view: { zoom, x: px - (px - view.x) * k, y: py - (py - view.y) * k } })
  },

  fitPage: () => {
    const nb = get().notebook
    if (!nb) return
    const page = nb.pages.find((p) => p.id === get().pageId)
    const { viewport } = get()
    if (!page || page.blocks.length === 0) {
      set({ view: { x: viewport.w / 2, y: viewport.h / 3, zoom: 1 } })
      return
    }
    const minX = Math.min(...page.blocks.map((b) => b.x))
    const minY = Math.min(...page.blocks.map((b) => b.y))
    const maxX = Math.max(...page.blocks.map((b) => b.x + b.w))
    const maxY = Math.max(...page.blocks.map((b) => b.y + b.h))
    const pad = 48
    const zoom = clamp(
      Math.min((viewport.w - pad * 2) / (maxX - minX), (viewport.h - pad * 2) / (maxY - minY)),
      0.12,
      2
    )
    set({
      view: {
        zoom,
        x: (viewport.w - (maxX - minX) * zoom) / 2 - minX * zoom,
        y: (viewport.h - (maxY - minY) * zoom) / 2 - minY * zoom
      }
    })
  },

  centerOnBlock: (id) => {
    const nb = get().notebook
    if (!nb) return
    const page = nb.pages.find((p) => p.id === get().pageId)
    const block = page?.blocks.find((b) => b.id === id)
    if (!block) return
    const { zoom } = get().view
    const { viewport } = get()
    set({
      view: {
        zoom,
        x: viewport.w / 2 - (block.x + block.w / 2) * zoom,
        y: viewport.h / 2 - (block.y + block.h / 2) * zoom
      }
    })
  },

  setTool: (patch) => {
    const tool = { ...get().tool, ...patch }
    localStorage.setItem('nb:tool', JSON.stringify(tool))
    set({ tool })
  },

  setTheme: (theme) => {
    const previous = get().theme
    localStorage.setItem('nb:theme', theme)
    document.documentElement.dataset.theme = theme
    void window.api.win.setBackground(theme === 'light' ? '#f6f1e7' : '#11141a')
    set({ theme })
    if (previous === theme) return
    const swap: Record<string, string> = {
      '#e8eaed': '#24211c',
      '#24211c': '#e8eaed',
      '#e8a33d': '#b4761e',
      '#b4761e': '#e8a33d',
      '#e0679a': '#b03a63',
      '#b03a63': '#e0679a',
      '#8f8cf0': '#5b57c4',
      '#5b57c4': '#8f8cf0',
      '#5ec8b8': '#1f8a7d',
      '#1f8a7d': '#5ec8b8',
      '#7fb5ff': '#2f6fb5',
      '#2f6fb5': '#7fb5ff'
    }
    const current = get().tool
    const mapped = swap[current.color]
    if (mapped) get().setTool({ color: mapped })
  },

  setWinState: (state) => set({ winState: state }),

  setSaving: (saving) => set({ saving }),

  setPalette: (open) => set({ paletteOpen: open }),

  setGraphEdit: (id) => set({ graphEditId: id }),

  setPendingFocus: (id) => set({ pendingFocus: id }),

  pushHistory: () => {
    const nb = get().notebook
    if (!nb) return
    set((s) => ({
      past: [...s.past.slice(-59), structuredClone(nb)],
      future: []
    }))
  },

  undo: () => {
    const { past, notebook } = get()
    if (!past.length || !notebook) return
    const prev = past[past.length - 1]
    set({
      past: past.slice(0, -1),
      future: [structuredClone(notebook), ...get().future].slice(0, 60),
      notebook: prev,
      pageId: prev.pages.some((p) => p.id === get().pageId) ? get().pageId : prev.pages[0].id,
      selectedId: null
    })
  },

  redo: () => {
    const { future, notebook } = get()
    if (!future.length || !notebook) return
    const next = future[0]
    set({
      future: future.slice(1),
      past: [...get().past, structuredClone(notebook)].slice(-60),
      notebook: next,
      pageId: next.pages.some((p) => p.id === get().pageId) ? get().pageId : next.pages[0].id,
      selectedId: null
    })
  }
}))
