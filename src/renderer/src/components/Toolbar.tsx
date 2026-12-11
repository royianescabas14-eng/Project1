import { useStore } from '../store'
import { assetUrl, measureImage } from '../lib/media'
import { Icon } from './Icon'

function worldCenter(): { x: number; y: number } {
  const { view, viewport } = useStore.getState()
  return {
    x: (viewport.w / 2 - view.x) / view.zoom,
    y: (viewport.h / 2 - view.y) / view.zoom
  }
}

export function Toolbar({
  sidebarOpen,
  toggleSidebar
}: {
  sidebarOpen: boolean
  toggleSidebar: () => void
}): React.JSX.Element {
  const zoom = useStore((s) => s.view.zoom)
  const canUndo = useStore((s) => s.past.length > 0)
  const canRedo = useStore((s) => s.future.length > 0)
  const addTextAt = useStore((s) => s.addTextAt)
  const addDrawAt = useStore((s) => s.addDrawAt)
  const addGraphAt = useStore((s) => s.addGraphAt)
  const addImageAsset = useStore((s) => s.addImageAsset)
  const addVideoAt = useStore((s) => s.addVideoAt)
  const zoomBy = useStore((s) => s.zoomBy)
  const fitPage = useStore((s) => s.fitPage)
  const setView = useStore((s) => s.setView)
  const undo = useStore((s) => s.undo)
  const redo = useStore((s) => s.redo)
  const setPalette = useStore((s) => s.setPalette)

  const insertText = (): void => {
    const c = worldCenter()
    addTextAt(c.x - 190, c.y - 60)
  }

  const insertDraw = (): void => {
    const c = worldCenter()
    addDrawAt(c.x - 240, c.y - 170)
  }

  const insertGraph = (): void => {
    const c = worldCenter()
    addGraphAt(c.x - 240, c.y - 170)
  }

  const insertImages = async (): Promise<void> => {
    const nb = useStore.getState().notebook
    if (!nb) return
    const paths = await window.api.assets.pick('image')
    for (const path of paths) {
      try {
        const asset = await window.api.assets.importPath(nb.id, path)
        const { w, h } = await measureImage(assetUrl(nb.id, asset))
        const scale = Math.min(1, 460 / Math.max(w, 260))
        const c = worldCenter()
        addImageAsset(asset, c.x - (w * scale) / 2, c.y - (h * scale) / 2, w * scale, h * scale)
      } catch (error) {
        console.error('Import failed', error)
      }
    }
  }

  const insertVideo = async (): Promise<void> => {
    const nb = useStore.getState().notebook
    if (!nb) return
    const paths = await window.api.assets.pick('video')
    for (const path of paths) {
      try {
        const asset = await window.api.assets.importPath(nb.id, path)
        const c = worldCenter()
        addVideoAt(c.x - 250, c.y - 150, { asset })
      } catch (error) {
        console.error('Import failed', error)
      }
    }
  }

  return (
    <div className="toolbar">
      <button
        className={`icon-btn ${sidebarOpen ? 'on' : ''}`}
        title="Toggle sidebar"
        onClick={toggleSidebar}
      >
        <Icon name="panel" />
      </button>

      <span className="tb-divider" />

      <button className="tool-btn" onClick={insertText} title="Add text (T)">
        <Icon name="text" />
        <span>Text</span>
      </button>
      <button className="tool-btn" onClick={insertDraw} title="Add drawing canvas">
        <Icon name="pen" />
        <span>Draw</span>
      </button>
      <button className="tool-btn" onClick={() => void insertImages()} title="Add image">
        <Icon name="image" />
        <span>Image</span>
      </button>
      <button className="tool-btn" onClick={() => void insertVideo()} title="Add video">
        <Icon name="video" />
        <span>Video</span>
      </button>
      <button className="tool-btn" onClick={insertGraph} title="Add graph">
        <Icon name="chart" />
        <span>Graph</span>
      </button>

      <span className="tb-divider" />

      <button className="icon-btn" onClick={undo} disabled={!canUndo} title="Undo (Ctrl+Z)">
        <Icon name="undo" />
      </button>
      <button className="icon-btn" onClick={redo} disabled={!canRedo} title="Redo (Ctrl+Shift+Z)">
        <Icon name="redo" />
      </button>

      <div className="tb-spacer" />

      <button className="icon-btn" onClick={() => setPalette(true)} title="Search (Ctrl+K)">
        <Icon name="search" />
      </button>

      <span className="tb-divider" />

      <div className="zoom-group">
        <button className="icon-btn" onClick={() => zoomBy(1 / 1.2)} title="Zoom out">
          <Icon name="zoomOut" />
        </button>
        <button
          className="zoom-label"
          title="Reset zoom to 100%"
          onClick={() => {
            const { view } = useStore.getState()
            setView({ ...view, zoom: 1 })
          }}
        >
          {Math.round(zoom * 100)}%
        </button>
        <button className="icon-btn" onClick={() => zoomBy(1.2)} title="Zoom in">
          <Icon name="zoomIn" />
        </button>
        <button className="icon-btn" onClick={fitPage} title="Fit to content">
          <Icon name="fit" />
        </button>
      </div>
    </div>
  )
}
