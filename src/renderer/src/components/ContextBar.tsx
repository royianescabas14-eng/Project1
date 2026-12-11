import { useRef, useState } from 'react'
import type {
  DrawBlockData,
  GraphBlockData,
  ImageBlockData,
  TextBlockData,
  VideoBlockData
} from '../types'
import { INK_COLORS, INK_COLORS_LIGHT } from '../types'
import { useStore } from '../store'
import { Icon } from './Icon'
import { Popover } from './Popover'

const HIGHLIGHTS = ['#f6e27a', '#a8e6a1', '#a8d8f0', '#f3b6d2', 'transparent']
const DRAW_SIZES = [2, 4, 8, 14]

function exec(cmd: string, value?: string): void {
  document.execCommand(cmd, false, value)
}

function CommonActions({ id }: { id: string }): React.JSX.Element {
  const duplicateBlock = useStore((s) => s.duplicateBlock)
  const removeBlock = useStore((s) => s.removeBlock)
  return (
    <div className="ctx-group ctx-right">
      <button className="icon-btn" title="Duplicate (Ctrl+D)" onClick={() => duplicateBlock(id)}>
        <Icon name="copy" />
      </button>
      <button className="icon-btn danger" title="Delete (Del)" onClick={() => removeBlock(id)}>
        <Icon name="trash" />
      </button>
    </div>
  )
}

// ---------------------------------------------------------------------------
// text
// ---------------------------------------------------------------------------

function TextContext({ block }: { block: TextBlockData }): React.JSX.Element {
  const theme = useStore((s) => s.theme)
  const [colorOpen, setColorOpen] = useState(false)
  const [hlOpen, setHlOpen] = useState(false)
  const [linkOpen, setLinkOpen] = useState(false)
  const [linkUrl, setLinkUrl] = useState('https://')
  const savedRange = useRef<Range | null>(null)
  const colorRef = useRef<HTMLButtonElement>(null)
  const hlRef = useRef<HTMLButtonElement>(null)
  const linkRef = useRef<HTMLButtonElement>(null)
  const colors = theme === 'light' ? INK_COLORS_LIGHT : INK_COLORS

  const keepFocus = (event: React.MouseEvent): void => event.preventDefault()

  const openLink = (): void => {
    const sel = window.getSelection()
    if (sel && sel.rangeCount) savedRange.current = sel.getRangeAt(0).cloneRange()
    setLinkOpen(true)
  }

  const applyLink = (): void => {
    const range = savedRange.current
    const sel = window.getSelection()
    if (range && sel) {
      sel.removeAllRanges()
      sel.addRange(range)
    }
    const url = linkUrl.trim()
    if (url) exec('createLink', url)
    setLinkOpen(false)
  }

  return (
    <div className="ctxbar-inner">
      <div className="ctx-group">
        <button className="fmt strong" onMouseDown={keepFocus} onClick={() => exec('bold')} title="Bold">
          B
        </button>
        <button className="fmt italic" onMouseDown={keepFocus} onClick={() => exec('italic')} title="Italic">
          I
        </button>
        <button className="fmt underline" onMouseDown={keepFocus} onClick={() => exec('underline')} title="Underline">
          U
        </button>
        <button className="fmt strike" onMouseDown={keepFocus} onClick={() => exec('strikeThrough')} title="Strikethrough">
          S
        </button>
      </div>

      <span className="ctx-divider" />

      <div className="ctx-group">
        <button className="fmt" onMouseDown={keepFocus} onClick={() => exec('formatBlock', 'h1')} title="Heading 1">
          H1
        </button>
        <button className="fmt" onMouseDown={keepFocus} onClick={() => exec('formatBlock', 'h2')} title="Heading 2">
          H2
        </button>
        <button className="fmt" onMouseDown={keepFocus} onClick={() => exec('formatBlock', 'div')} title="Normal text">
          ¶
        </button>
      </div>

      <span className="ctx-divider" />

      <div className="ctx-group">
        <button className="fmt" onMouseDown={keepFocus} onClick={() => exec('insertUnorderedList')} title="Bullet list">
          •≡
        </button>
        <button className="fmt" onMouseDown={keepFocus} onClick={() => exec('insertOrderedList')} title="Numbered list">
          1≡
        </button>
        <button
          className="fmt"
          onMouseDown={keepFocus}
          onClick={() =>
            exec(
              'insertHTML',
              '<div class="chk"><input type="checkbox" contenteditable="false"><span>&nbsp;To-do</span></div><div><br></div>'
            )
          }
          title="Checklist"
        >
          ☑
        </button>
        <button className="fmt" onMouseDown={keepFocus} onClick={() => exec('formatBlock', 'blockquote')} title="Quote">
          ❝
        </button>
      </div>

      <span className="ctx-divider" />

      <div className="ctx-group">
        <div className="popover-wrap">
          <button
            ref={colorRef}
            className="fmt wide"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => setColorOpen((v) => !v)}
            title="Text color"
          >
            A<span className="color-strip" />
          </button>
          <Popover open={colorOpen} anchor={colorRef} className="swatch-pop" onMouseDown={keepFocus}>
            {colors.map((color) => (
              <button
                key={color}
                className="swatch"
                style={{ background: color }}
                onClick={() => {
                  exec('foreColor', color)
                  setColorOpen(false)
                }}
              />
            ))}
          </Popover>
        </div>

        <div className="popover-wrap">
          <button
            ref={hlRef}
            className="fmt wide"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => setHlOpen((v) => !v)}
            title="Highlight"
          >
            <span className="hl-mark" />
          </button>
          <Popover open={hlOpen} anchor={hlRef} className="swatch-pop" onMouseDown={keepFocus}>
            {HIGHLIGHTS.map((color) => (
              <button
                key={color}
                className={`swatch ${color === 'transparent' ? 'none' : ''}`}
                style={{ background: color }}
                onClick={() => {
                  exec('hiliteColor', color === 'transparent' ? 'transparent' : color)
                  setHlOpen(false)
                }}
              />
            ))}
          </Popover>
        </div>

        <div className="popover-wrap">
          <button
            ref={linkRef}
            className="fmt wide"
            onMouseDown={(e) => e.preventDefault()}
            onClick={openLink}
            title="Add link"
          >
            <Icon name="link" size={15} />
          </button>
          <Popover open={linkOpen} anchor={linkRef} className="link-pop" onMouseDown={(e) => e.stopPropagation()}>
            <input
              autoFocus
              value={linkUrl}
              onChange={(e) => setLinkUrl(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') applyLink()
                if (e.key === 'Escape') setLinkOpen(false)
              }}
            />
            <button className="mini-btn" onClick={applyLink}>
              Apply
            </button>
          </Popover>
        </div>

        <button
          className="fmt"
          onMouseDown={keepFocus}
          onClick={() => exec('removeFormat')}
          title="Clear formatting"
        >
          T<sub>x</sub>
        </button>
      </div>

      <div className="ctx-right">
        <span className="ctx-tag">Text</span>
        <CommonActions id={block.id} />
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// draw
// ---------------------------------------------------------------------------

function DrawContext({ block }: { block: DrawBlockData }): React.JSX.Element {
  const tool = useStore((s) => s.tool)
  const theme = useStore((s) => s.theme)
  const setTool = useStore((s) => s.setTool)
  const updateBlock = useStore((s) => s.updateBlock)
  const pushHistory = useStore((s) => s.pushHistory)
  const colors = theme === 'light' ? INK_COLORS_LIGHT : INK_COLORS

  return (
    <div className="ctxbar-inner">
      <div className="ctx-group">
        <button
          className={`seg ${tool.tool === 'pen' ? 'on' : ''}`}
          onClick={() => setTool({ tool: 'pen' })}
          title="Pen"
        >
          <Icon name="pen" />
        </button>
        <button
          className={`seg ${tool.tool === 'highlighter' ? 'on' : ''}`}
          onClick={() => setTool({ tool: 'highlighter' })}
          title="Highlighter"
        >
          <Icon name="highlighter" />
        </button>
        <button
          className={`seg ${tool.tool === 'eraser' ? 'on' : ''}`}
          onClick={() => setTool({ tool: 'eraser' })}
          title="Eraser"
        >
          <Icon name="eraser" />
        </button>
      </div>

      <span className="ctx-divider" />

      <div className="ctx-group swatch-row">
        {colors.map((color) => (
          <button
            key={color}
            className={`swatch ${tool.color === color ? 'active' : ''}`}
            style={{ background: color }}
            onClick={() => setTool({ color, tool: tool.tool === 'eraser' ? 'pen' : tool.tool })}
            title={color}
          />
        ))}
      </div>

      <span className="ctx-divider" />

      <div className="ctx-group">
        {DRAW_SIZES.map((size) => (
          <button
            key={size}
            className={`size-btn ${tool.size === size ? 'on' : ''}`}
            onClick={() => setTool({ size })}
            title={`${size}px`}
          >
            <span style={{ width: size, height: size, background: tool.color }} />
          </button>
        ))}
      </div>

      <span className="ctx-divider" />

      <label className="ctx-select">
        <Icon name="grid" size={14} />
        <select value={block.bg} onChange={(e) => updateBlock(block.id, { bg: e.target.value as DrawBlockData['bg'] }, { history: true })}>
          <option value="dots">Dotted</option>
          <option value="grid">Grid</option>
          <option value="ruled">Ruled</option>
          <option value="blank">Blank</option>
        </select>
      </label>

      <button
        className="fmt"
        onClick={() => {
          if (block.strokes.length === 0) return
          if (window.confirm('Clear all ink in this block?')) {
            pushHistory()
            updateBlock(block.id, { strokes: [] })
          }
        }}
        title="Clear ink"
      >
        Clear
      </button>

      <div className="ctx-right">
        <span className="ctx-tag">Ink</span>
        <CommonActions id={block.id} />
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// media
// ---------------------------------------------------------------------------

function MediaContext({ block }: { block: ImageBlockData | VideoBlockData }): React.JSX.Element {
  const updateBlock = useStore((s) => s.updateBlock)
  const [urlOpen, setUrlOpen] = useState(false)
  const [urlDraft, setUrlDraft] = useState(block.type === 'video' ? (block.url ?? '') : '')

  const replace = async (): Promise<void> => {
    const nb = useStore.getState().notebook
    if (!nb) return
    const paths = await window.api.assets.pick(block.type === 'image' ? 'image' : 'video')
    if (!paths.length) return
    try {
      const asset = await window.api.assets.importPath(nb.id, paths[0])
      if (block.type === 'image') updateBlock(block.id, { asset }, { history: true })
      else updateBlock(block.id, { asset, url: undefined }, { history: true })
    } catch (error) {
      console.error('Import failed', error)
    }
  }

  return (
    <div className="ctxbar-inner">
      <div className="ctx-group">
        <button className="tool-btn" onClick={() => void replace()}>
          <Icon name={block.type === 'image' ? 'image' : 'video'} />
          <span>Replace</span>
        </button>
        {block.type === 'video' && (
          <button className="tool-btn" onClick={() => setUrlOpen(true)}>
            <Icon name="link" />
            <span>{block.url ? 'Edit link' : 'Use link'}</span>
          </button>
        )}
      </div>

      <div className="ctx-right">
        <span className="ctx-tag">{block.type === 'image' ? 'Image' : 'Video'}</span>
        <CommonActions id={block.id} />
      </div>

      {urlOpen && block.type === 'video' && (
        <div className="modal-backdrop" onClick={() => setUrlOpen(false)}>
          <div className="modal small" onClick={(e) => e.stopPropagation()}>
            <div className="modal-title">Video link</div>
            <div className="modal-sub">YouTube, Vimeo or a direct video URL.</div>
            <input
              className="modal-input"
              autoFocus
              placeholder="https://www.youtube.com/watch?v=…"
              value={urlDraft}
              onChange={(e) => setUrlDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') setUrlOpen(false)
              }}
            />
            <div className="modal-actions">
              <button className="btn ghost" onClick={() => setUrlOpen(false)}>
                Cancel
              </button>
              <button
                className="btn accent"
                onClick={() => {
                  const url = urlDraft.trim()
                  updateBlock(block.id, { url: url || undefined, asset: url ? undefined : block.asset }, { history: true })
                  setUrlOpen(false)
                }}
              >
                Save
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

// ---------------------------------------------------------------------------
// graph
// ---------------------------------------------------------------------------

function GraphContext({ block }: { block: GraphBlockData }): React.JSX.Element {
  const setGraphEdit = useStore((s) => s.setGraphEdit)
  return (
    <div className="ctxbar-inner">
      <div className="ctx-group">
        <button className="tool-btn" onClick={() => setGraphEdit(block.id)}>
          <Icon name="sliders" />
          <span>Edit graph</span>
        </button>
        <button className="tool-btn" onClick={() => setGraphEdit(block.id)}>
          <Icon name="chart" />
          <span>{block.mode === 'function' ? 'y = f(x)' : 'Chart'}</span>
        </button>
      </div>
      <div className="ctx-right">
        <span className="ctx-tag">Graph</span>
        <CommonActions id={block.id} />
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------

export function ContextBar(): React.JSX.Element {
  const block = useStore(
    (s) =>
      s.notebook?.pages.find((p) => p.id === s.pageId)?.blocks.find((b) => b.id === s.selectedId) ??
      null
  )

  if (!block) {
    return (
      <div className="contextbar hint">
        <span>Double-click to write</span>
        <span className="dot">·</span>
        <span>Drag the grip to move a block</span>
        <span className="dot">·</span>
        <span>Ctrl + wheel to zoom</span>
        <span className="dot">·</span>
        <span>Drop images &amp; videos anywhere</span>
      </div>
    )
  }

  return (
    <div className="contextbar">
      {block.type === 'text' && <TextContext block={block} />}
      {block.type === 'draw' && <DrawContext block={block} />}
      {block.type === 'image' && <MediaContext block={block} />}
      {block.type === 'video' && <MediaContext block={block} />}
      {block.type === 'graph' && <GraphContext block={block} />}
    </div>
  )
}
