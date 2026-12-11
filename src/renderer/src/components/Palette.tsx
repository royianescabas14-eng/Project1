import { useEffect, useMemo, useRef, useState } from 'react'
import { useStore } from '../store'
import { stripHtml } from '../lib/util'
import { Icon } from './Icon'

interface Result {
  pageId: string
  pageName: string
  blockId?: string
  title: string
  snippet: string
}

export function Palette(): React.JSX.Element | null {
  const open = useStore((s) => s.paletteOpen)
  const notebook = useStore((s) => s.notebook)
  const pageId = useStore((s) => s.pageId)
  const setPalette = useStore((s) => s.setPalette)
  const setPage = useStore((s) => s.setPage)
  const select = useStore((s) => s.select)
  const centerOnBlock = useStore((s) => s.centerOnBlock)
  const [query, setQuery] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (open) {
      setQuery('')
      const t = setTimeout(() => inputRef.current?.focus(), 30)
      return () => clearTimeout(t)
    }
    return undefined
  }, [open])

  const results = useMemo<Result[]>(() => {
    if (!notebook) return []
    const q = query.trim().toLowerCase()
    const out: Result[] = []
    for (const page of notebook.pages) {
      if (!q || page.name.toLowerCase().includes(q)) {
        out.push({
          pageId: page.id,
          pageName: page.name,
          title: page.name,
          snippet: page.id === pageId ? 'Current page' : `${page.blocks.length} blocks`
        })
      }
      for (const block of page.blocks) {
        if (block.type === 'text') {
          const text = stripHtml(block.html)
          if (q && text.toLowerCase().includes(q)) {
            const at = text.toLowerCase().indexOf(q)
            out.push({
              pageId: page.id,
              pageName: page.name,
              blockId: block.id,
              title: text.slice(Math.max(0, at - 20), at + 60),
              snippet: 'Text'
            })
          }
        } else if (block.type === 'graph' && block.title) {
          if (q && block.title.toLowerCase().includes(q)) {
            out.push({ pageId: page.id, pageName: page.name, blockId: block.id, title: block.title, snippet: 'Graph' })
          }
        } else if (block.type === 'image' && q && 'image picture photo'.includes(q)) {
          out.push({ pageId: page.id, pageName: page.name, blockId: block.id, title: 'Image', snippet: 'Image' })
        } else if (block.type === 'video' && q && 'video clip'.includes(q)) {
          out.push({ pageId: page.id, pageName: page.name, blockId: block.id, title: 'Video', snippet: 'Video' })
        }
      }
    }
    return out.slice(0, 40)
  }, [notebook, query, pageId])

  if (!open) return null

  const jump = (result: Result): void => {
    setPage(result.pageId)
    setPalette(false)
    if (result.blockId) {
      setTimeout(() => {
        select(result.blockId!)
        centerOnBlock(result.blockId!)
      }, 30)
    }
  }

  return (
    <div className="modal-backdrop" onClick={() => setPalette(false)}>
      <div className="modal palette" onClick={(e) => e.stopPropagation()}>
        <div className="palette-search">
          <Icon name="search" size={17} />
          <input
            ref={inputRef}
            value={query}
            placeholder="Search pages and notes…"
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') setPalette(false)
              if (e.key === 'Enter' && results[0]) jump(results[0])
            }}
          />
          <kbd>Esc</kbd>
        </div>
        <div className="palette-results">
          {results.length === 0 && <div className="palette-empty">No matches</div>}
          {results.map((result, i) => (
            <button
              key={`${result.pageId}-${result.blockId ?? 'page'}-${i}`}
              className="palette-row"
              onClick={() => jump(result)}
            >
              <span className="palette-badge">{result.pageName}</span>
              <span className="palette-text">{result.title || 'Untitled'}</span>
              <span className="palette-kind">{result.snippet}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
