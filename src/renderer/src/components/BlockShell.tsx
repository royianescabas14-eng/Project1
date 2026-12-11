import type { ReactNode } from 'react'
import type { Block } from '../types'
import { useStore } from '../store'

const MIN_W = 80
const MIN_H = 48

const HANDLES = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'] as const
type Handle = (typeof HANDLES)[number]

export function BlockShell({
  block,
  children,
  dragBody = false,
  dragStrip = false
}: {
  block: Block
  children: ReactNode
  dragBody?: boolean
  dragStrip?: boolean
}): React.JSX.Element {
  const selected = useStore((s) => s.selectedId === block.id)
  const zoom = useStore((s) => s.view.zoom)

  const beginMove = (clientX: number, clientY: number): void => {
    const state = useStore.getState()
    if (state.selectedId !== block.id) state.select(block.id)
    state.bringToFront(block.id)
    state.pushHistory()
    const startX = clientX
    const startY = clientY
    const bx = block.x
    const by = block.y
    const z = state.view.zoom
    const onMove = (ev: PointerEvent): void => {
      useStore.getState().updateBlock(block.id, {
        x: Math.round(bx + (ev.clientX - startX) / z),
        y: Math.round(by + (ev.clientY - startY) / z)
      })
    }
    const onUp = (): void => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onUp)
    }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onUp)
  }

  const startMove = (event: React.PointerEvent): void => {
    if (event.button !== 0) return
    event.preventDefault()
    event.stopPropagation()
    beginMove(event.clientX, event.clientY)
  }

  const startResize = (event: React.PointerEvent, dir: Handle): void => {
    if (event.button !== 0) return
    event.preventDefault()
    event.stopPropagation()
    const state = useStore.getState()
    state.select(block.id)
    state.pushHistory()
    const startX = event.clientX
    const startY = event.clientY
    const { x, y, w, h } = block
    const z = state.view.zoom
    const onMove = (ev: PointerEvent): void => {
      const dx = (ev.clientX - startX) / z
      const dy = (ev.clientY - startY) / z
      let nx = x
      let ny = y
      let nw = w
      let nh = h
      if (dir.includes('e')) nw = Math.max(MIN_W, w + dx)
      if (dir.includes('s')) nh = Math.max(MIN_H, h + dy)
      if (dir.includes('w')) {
        nw = Math.max(MIN_W, w - dx)
        nx = x + (w - nw)
      }
      if (dir.includes('n')) {
        nh = Math.max(MIN_H, h - dy)
        ny = y + (h - nh)
      }
      useStore.getState().resizeBlock(block.id, Math.round(nx), Math.round(ny), Math.round(nw), Math.round(nh))
    }
    const onUp = (): void => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onUp)
    }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onUp)
  }

  return (
    <div
      className={`block block-${block.type} ${selected ? 'selected' : ''}`}
      style={{
        transform: `translate(${block.x}px, ${block.y}px)`,
        width: block.w,
        height: block.h,
        zIndex: block.z + 1
      }}
      onPointerDown={(event) => {
        if (event.button !== 0) return
        const state = useStore.getState()
        if (state.selectedId !== block.id) {
          state.select(block.id)
          state.bringToFront(block.id)
        }
        if (dragBody) startMove(event)
      }}
    >
      {children}

      <button
        type="button"
        className="block-grip nodrag"
        title="Drag to move"
        style={{ fontSize: 12 / zoom }}
        onPointerDown={startMove}
      >
        <svg viewBox="0 0 10 16" width={8 / zoom} height={13 / zoom} fill="currentColor">
          <circle cx="2" cy="2" r="1.4" />
          <circle cx="8" cy="2" r="1.4" />
          <circle cx="2" cy="8" r="1.4" />
          <circle cx="8" cy="8" r="1.4" />
          <circle cx="2" cy="14" r="1.4" />
          <circle cx="8" cy="14" r="1.4" />
        </svg>
      </button>

      {dragStrip && <div className="block-dragstrip nodrag" onPointerDown={startMove} />}

      {selected &&
        HANDLES.map((dir) => (
          <div
            key={dir}
            className={`handle handle-${dir}`}
            onPointerDown={(e) => startResize(e, dir)}
          />
        ))}
    </div>
  )
}
