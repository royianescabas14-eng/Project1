import { useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { CSSProperties, MouseEvent, ReactNode, RefObject } from 'react'

interface PopoverProps {
  open: boolean
  anchor: RefObject<HTMLElement | null>
  className?: string
  onMouseDown?: (event: MouseEvent) => void
  children: ReactNode
}

/**
 * Floating panel anchored to a button. Rendered into <body> so parent
 * overflow (e.g. the scrollable context bar) cannot clip it.
 */
export function Popover({ open, anchor, className = '', onMouseDown, children }: PopoverProps): React.JSX.Element | null {
  const ref = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState<{ left: number; bottom: number } | null>(null)

  useLayoutEffect(() => {
    if (!open) {
      setPos(null)
      return
    }
    const place = (): void => {
      const a = anchor.current
      const el = ref.current
      if (!a || !el) return
      const r = a.getBoundingClientRect()
      const width = el.offsetWidth
      const height = el.offsetHeight
      let left = r.right - width
      left = Math.max(8, Math.min(left, window.innerWidth - width - 8))
      let bottom = window.innerHeight - r.top + 8
      if (height && bottom + height > window.innerHeight - 8) {
        bottom = Math.max(8, window.innerHeight - height - 8)
      }
      setPos((prev) =>
        prev && Math.abs(prev.left - left) < 0.5 && Math.abs(prev.bottom - bottom) < 0.5
          ? prev
          : { left, bottom }
      )
    }
    place()
    const observer = new ResizeObserver(place)
    if (ref.current) observer.observe(ref.current)
    window.addEventListener('resize', place)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', place)
    }
  }, [open, anchor])

  if (!open) return null

  const style: CSSProperties = {
    position: 'fixed',
    left: pos ? pos.left : -9999,
    bottom: pos ? pos.bottom : 0,
    right: 'auto',
    top: 'auto'
  }

  return createPortal(
    <div ref={ref} className={`popover ${className}`} style={style} onMouseDown={onMouseDown}>
      {children}
    </div>,
    document.body
  )
}
