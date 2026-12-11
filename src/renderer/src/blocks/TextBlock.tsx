import { useEffect, useRef } from 'react'
import type { TextBlockData } from '../types'
import { useStore } from '../store'

export function TextBlock({ block }: { block: TextBlockData }): React.JSX.Element {
  const ref = useRef<HTMLDivElement>(null)
  const dirtyRef = useRef(false)
  const pendingFocus = useStore((s) => s.pendingFocus)
  const setPendingFocus = useStore((s) => s.setPendingFocus)
  const updateBlock = useStore((s) => s.updateBlock)
  const pushHistory = useStore((s) => s.pushHistory)
  const select = useStore((s) => s.select)

  // seed content once per block
  useEffect(() => {
    if (ref.current) ref.current.innerHTML = block.html
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [block.id])

  // external updates (undo / palette jump) while not editing
  useEffect(() => {
    const el = ref.current
    if (el && document.activeElement !== el && el.innerHTML !== block.html) {
      el.innerHTML = block.html
    }
  }, [block.html])

  useEffect(() => {
    if (pendingFocus !== block.id || !ref.current) return
    setPendingFocus(null)
    const el = ref.current
    el.focus()
    const range = document.createRange()
    range.selectNodeContents(el)
    range.collapse(false)
    const sel = window.getSelection()
    sel?.removeAllRanges()
    sel?.addRange(range)
  }, [pendingFocus, block.id, setPendingFocus])

  const handleInput = (): void => {
    const el = ref.current
    if (!el) return
    if (!dirtyRef.current) {
      dirtyRef.current = true
      pushHistory()
    }
    updateBlock(block.id, { html: el.innerHTML })
    if (el.scrollHeight > block.h - 18) {
      const needed = Math.max(120, el.scrollHeight + 6)
      if (needed > block.h + 2 && needed < 4000) updateBlock(block.id, { h: needed })
    }
  }

  const handleClick = (event: React.MouseEvent): void => {
    const target = event.target as HTMLElement
    if (target instanceof HTMLInputElement && target.type === 'checkbox') {
      if (target.checked) target.setAttribute('checked', 'checked')
      else target.removeAttribute('checked')
      handleInput()
    }
  }

  return (
    <div
      ref={ref}
      className="nb-text"
      contentEditable
      suppressContentEditableWarning
      spellCheck
      data-placeholder="Write something…"
      onFocus={() => {
        select(block.id)
        dirtyRef.current = false
      }}
      onInput={handleInput}
      onClick={handleClick}
    />
  )
}
