import { useEffect, useRef } from 'react'
import type { Block } from '../types'
import { useStore } from '../store'
import { importFile, measureImage, mediaKindOf, assetUrl } from '../lib/media'
import { screenToWorld } from '../lib/util'
import { BlockShell } from './BlockShell'
import { TextBlock } from '../blocks/TextBlock'
import { DrawBlock } from '../blocks/DrawBlock'
import { ImageBlock } from '../blocks/ImageBlock'
import { VideoBlock } from '../blocks/VideoBlock'
import { GraphBlock } from '../blocks/GraphBlock'

function BlockView({ block }: { block: Block }): React.JSX.Element {
  switch (block.type) {
    case 'text':
      return (
        <BlockShell block={block}>
          <TextBlock block={block} />
        </BlockShell>
      )
    case 'draw':
      return (
        <BlockShell block={block}>
          <DrawBlock block={block} />
        </BlockShell>
      )
    case 'image':
      return (
        <BlockShell block={block} dragBody>
          <ImageBlock block={block} />
        </BlockShell>
      )
    case 'video':
      return (
        <BlockShell block={block} dragStrip>
          <VideoBlock block={block} />
        </BlockShell>
      )
    case 'graph':
      return (
        <BlockShell block={block} dragBody>
          <GraphBlock block={block} />
        </BlockShell>
      )
  }
}

export function CanvasViewport(): React.JSX.Element {
  const containerRef = useRef<HTMLDivElement>(null)
  const view = useStore((s) => s.view)
  const page = useStore((s) => s.notebook?.pages.find((p) => p.id === s.pageId) ?? null)
  const addTextAt = useStore((s) => s.addTextAt)
  const addImageAsset = useStore((s) => s.addImageAsset)
  const addVideoAt = useStore((s) => s.addVideoAt)
  const select = useStore((s) => s.select)

  useEffect(() => {
    const el = containerRef.current
    if (!el) return
    const ro = new ResizeObserver(() => {
      useStore.getState().setViewport({ w: el.clientWidth, h: el.clientHeight })
    })
    ro.observe(el)
    useStore.getState().setViewport({ w: el.clientWidth, h: el.clientHeight })
    return () => ro.disconnect()
  }, [])

  useEffect(() => {
    const el = containerRef.current
    if (!el) return
    const onWheel = (event: WheelEvent): void => {
      const target = event.target as HTMLElement | null
      if (target?.closest('.nb-text, .modal, .popover')) return
      event.preventDefault()
      const state = useStore.getState()
      if (event.ctrlKey || event.metaKey) {
        const rect = el.getBoundingClientRect()
        state.zoomBy(
          Math.exp(-event.deltaY * (event.deltaMode === 1 ? 0.05 : 0.0016)),
          event.clientX - rect.left,
          event.clientY - rect.top
        )
      } else {
        state.setView((v) => ({ ...v, x: v.x - event.deltaX, y: v.y - event.deltaY }))
      }
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [])

  const startPan = (event: React.PointerEvent): void => {
    const el = containerRef.current
    if (!el) return
    const v = { ...useStore.getState().view }
    const sx = event.clientX
    const sy = event.clientY
    const onMove = (ev: PointerEvent): void => {
      useStore.getState().setView({ x: v.x + ev.clientX - sx, y: v.y + ev.clientY - sy, zoom: v.zoom })
    }
    const onUp = (): void => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onUp)
      el.classList.remove('panning')
    }
    el.classList.add('panning')
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onUp)
  }

  const onPointerDown = (event: React.PointerEvent): void => {
    const target = event.target as HTMLElement
    const onBg = target.dataset.canvasBg !== undefined
    if (!onBg) return
    if (event.button === 0 || event.button === 1) {
      if (event.button === 0) select(null)
      startPan(event)
    }
  }

  const onDoubleClick = (event: React.MouseEvent): void => {
    const target = event.target as HTMLElement
    if (target.dataset.canvasBg === undefined) return
    const el = containerRef.current
    if (!el) return
    const world = screenToWorld(event.clientX, event.clientY, el.getBoundingClientRect(), useStore.getState().view)
    addTextAt(world.x - 24, world.y - 18)
  }

  const handleFiles = async (files: File[], clientX: number, clientY: number): Promise<void> => {
    const nb = useStore.getState().notebook
    const el = containerRef.current
    if (!nb || !el) return
    const world = screenToWorld(clientX, clientY, el.getBoundingClientRect(), useStore.getState().view)
    let offset = 0
    for (const file of files) {
      const kind = mediaKindOf(file)
      if (!kind) continue
      try {
        const asset = await importFile(nb.id, file)
        if (kind === 'image') {
          const { w, h } = await measureImage(assetUrl(nb.id, asset))
          const scale = Math.min(1, 420 / Math.max(w, 260))
          addImageAsset(asset, world.x + offset, world.y + offset, w * scale, h * scale)
        } else {
          addVideoAt(world.x + offset, world.y + offset, { asset })
        }
        offset += 26
      } catch (error) {
        console.error('Import failed', error)
      }
    }
  }

  useEffect(() => {
    const onDrop = (event: DragEvent): void => {
      event.preventDefault()
      const files = Array.from(event.dataTransfer?.files ?? [])
      if (files.length) void handleFiles(files, event.clientX, event.clientY)
    }
    const onDragOver = (event: DragEvent): void => {
      event.preventDefault()
      if (event.dataTransfer) event.dataTransfer.dropEffect = 'copy'
    }
    const onPaste = (event: ClipboardEvent): void => {
      const target = event.target as HTMLElement
      if (target.isContentEditable || target.tagName === 'INPUT' || target.tagName === 'TEXTAREA') return
      const files = Array.from(event.clipboardData?.files ?? []).filter((f) => f.type.startsWith('image/'))
      if (!files.length) return
      event.preventDefault()
      const el = containerRef.current
      if (!el) return
      const rect = el.getBoundingClientRect()
      void handleFiles(files, rect.left + rect.width / 2, rect.top + rect.height / 2)
    }
    window.addEventListener('drop', onDrop)
    window.addEventListener('dragover', onDragOver)
    window.addEventListener('paste', onPaste)
    return () => {
      window.removeEventListener('drop', onDrop)
      window.removeEventListener('dragover', onDragOver)
      window.removeEventListener('paste', onPaste)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const empty = !page || page.blocks.length === 0

  return (
    <div
      ref={containerRef}
      className="canvas"
      onPointerDown={onPointerDown}
      onDoubleClick={onDoubleClick}
      style={{ ['--iz' as string]: 1 / view.zoom }}
    >
      <div
        data-canvas-bg
        className="canvas-bg"
        style={{
          backgroundSize: `${24 * view.zoom}px ${24 * view.zoom}px`,
          backgroundPosition: `${view.x}px ${view.y}px`
        }}
      />
      <div
        className="world"
        style={{
          transform: `translate(${view.x}px, ${view.y}px) scale(${view.zoom})`,
          ['--z' as string]: view.zoom,
          ['--iz' as string]: 1 / view.zoom
        }}
      >
        {page?.blocks.map((block) => <BlockView key={block.id} block={block} />)}
      </div>
      {empty && (
        <div className="empty-hint">
          <div className="empty-title">A blank page</div>
          <div>Double-click anywhere to write</div>
          <div>Drop an image or video here · add a graph from the toolbar</div>
        </div>
      )}
    </div>
  )
}
