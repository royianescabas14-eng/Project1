import { useEffect, useState } from 'react'
import { useStore } from '../store'
import { Icon } from './Icon'

export function TitleBar(): React.JSX.Element {
  const notebook = useStore((s) => s.notebook)
  const page = useStore((s) => s.notebook?.pages.find((p) => p.id === s.pageId) ?? null)
  const winState = useStore((s) => s.winState)
  const saving = useStore((s) => s.saving)
  const theme = useStore((s) => s.theme)
  const setTheme = useStore((s) => s.setTheme)
  const renameNotebook = useStore((s) => s.renameNotebook)

  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState('')
  const [opacity, setOpacity] = useState(() => {
    const saved = Number(localStorage.getItem('nb:opacity'))
    return Number.isFinite(saved) && saved > 0 ? saved : 1
  })
  const [opacityOpen, setOpacityOpen] = useState(false)

  useEffect(() => {
    void window.api.win.setOpacity(opacity)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const applyOpacity = (value: number): void => {
    setOpacity(value)
    localStorage.setItem('nb:opacity', String(value))
    void window.api.win.setOpacity(value)
  }

  const startRename = (): void => {
    if (!notebook) return
    setDraft(notebook.name)
    setEditing(true)
  }

  const commitRename = (): void => {
    setEditing(false)
    const name = draft.trim()
    if (name && name !== notebook?.name) void renameNotebook(name)
  }

  const clickThroughTitle = winState.clickThrough
    ? 'Click-through is ON (Ctrl+Alt+L to turn off)'
    : 'Click-through mode (Ctrl+Alt+L)'

  return (
    <header className="titlebar">
      <div className="tb-brand no-drag">
        <span className="app-dot" />
        <span className="app-name">Notebook</span>
      </div>

      <div className="tb-title no-drag">
        {editing ? (
          <input
            className="tb-rename"
            autoFocus
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={commitRename}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commitRename()
              if (e.key === 'Escape') setEditing(false)
            }}
          />
        ) : (
          <button className="tb-name-btn" onDoubleClick={startRename} title="Double-click to rename">
            {notebook?.name ?? 'Notebook'}
          </button>
        )}
        <span className="tb-sep">/</span>
        <span className="tb-page">{page?.name ?? ''}</span>
      </div>

      <div className="tb-drag" />

      <div className="tb-right no-drag">
        <span className={`save-state ${saving}`} title="Autosave">
          {saving === 'saving' ? 'Saving…' : saving === 'error' ? 'Save failed' : 'Saved'}
        </span>

        <button
          className={`icon-btn ${winState.alwaysOnTop ? 'on' : ''}`}
          title={winState.alwaysOnTop ? 'Unpin (stop floating on top)' : 'Keep on top'}
          onClick={() => void window.api.win.setAlwaysOnTop(!winState.alwaysOnTop)}
        >
          <Icon name="pin" />
        </button>

        <div className="popover-wrap">
          <button
            className={`icon-btn ${opacity < 0.99 ? 'on' : ''}`}
            title="Window opacity"
            onClick={() => setOpacityOpen((v) => !v)}
          >
            <Icon name="droplet" />
          </button>
          {opacityOpen && (
            <div className="popover opacity-popover">
              <div className="popover-title">Opacity {Math.round(opacity * 100)}%</div>
              <input
                type="range"
                min={35}
                max={100}
                value={Math.round(opacity * 100)}
                onChange={(e) => applyOpacity(Number(e.target.value) / 100)}
              />
              <button className="mini-btn" onClick={() => applyOpacity(1)}>
                Reset to 100%
              </button>
            </div>
          )}
        </div>

        <button
          className={`icon-btn ${winState.clickThrough ? 'on' : ''}`}
          title={clickThroughTitle}
          onClick={() => void window.api.win.setClickThrough(!winState.clickThrough)}
        >
          <Icon name="eyeOff" />
        </button>

        <button className="icon-btn" title="Toggle theme" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>
          <Icon name={theme === 'dark' ? 'sun' : 'moon'} />
        </button>

        <span className="tb-divider" />

        <button
          className="icon-btn"
          title={winState.collapsed ? 'Expand' : 'Collapse to bar'}
          onClick={() => void window.api.win.collapse(!winState.collapsed)}
        >
          <Icon name={winState.collapsed ? 'chevronDown' : 'chevronUp'} />
        </button>
        <button className="icon-btn" title="Hide to tray" onClick={() => void window.api.win.hide()}>
          <Icon name="minus" />
        </button>
        <button className="icon-btn close" title="Hide (quit from tray)" onClick={() => void window.api.win.hide()}>
          <Icon name="x" />
        </button>
      </div>
    </header>
  )
}
