import { useEffect, useRef, useState } from 'react'
import { useStore } from './store'
import { TitleBar } from './components/TitleBar'
import { Toolbar } from './components/Toolbar'
import { Sidebar } from './components/Sidebar'
import { CanvasViewport } from './components/CanvasViewport'
import { ContextBar } from './components/ContextBar'
import { GraphDialog } from './components/GraphDialog'
import { Palette } from './components/Palette'

export default function App(): React.JSX.Element {
  const ready = useStore((s) => s.ready)
  const theme = useStore((s) => s.theme)
  const winState = useStore((s) => s.winState)
  const init = useStore((s) => s.init)
  const setTheme = useStore((s) => s.setTheme)
  const setWinState = useStore((s) => s.setWinState)
  const [sidebarOpen, setSidebarOpen] = useState(() => localStorage.getItem('nb:sidebar') !== '0')
  const saveTimer = useRef<number | undefined>(undefined)
  const viewTimer = useRef<number | undefined>(undefined)

  useEffect(() => {
    void init()
  }, [init])

  useEffect(() => {
    setTheme(theme)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    document.documentElement.dataset.theme = theme
  }, [theme])

  useEffect(() => {
    void window.api.win.state().then((state) => setWinState(state))
    return window.api.win.onState((state) => setWinState(state))
  }, [setWinState])

  // autosave
  useEffect(() => {
    const unsubscribe = useStore.subscribe((state, prev) => {
      if (!state.ready || !prev.ready) return
      if (!state.notebook || state.notebook === prev.notebook) return
      window.clearTimeout(saveTimer.current)
      saveTimer.current = window.setTimeout(async () => {
        const nb = useStore.getState().notebook
        if (!nb) return
        useStore.getState().setSaving('saving')
        try {
          await window.api.nb.save(nb.id, nb)
          useStore.getState().setSaving('saved')
        } catch (error) {
          console.error('Autosave failed', error)
          useStore.getState().setSaving('error')
        }
      }, 500)
    })
    return () => {
      unsubscribe()
      window.clearTimeout(saveTimer.current)
    }
  }, [])

  // remember where you were looking on each page
  useEffect(() => {
    const unsubscribe = useStore.subscribe((state, prev) => {
      if (state.view === prev.view || !state.pageId) return
      window.clearTimeout(viewTimer.current)
      viewTimer.current = window.setTimeout(() => {
        const current = useStore.getState()
        if (!current.pageId) return
        try {
          localStorage.setItem(`nb:view:${current.pageId}`, JSON.stringify(current.view))
        } catch {
          /* ignore */
        }
      }, 300)
    })
    const flush = (): void => {
      window.clearTimeout(viewTimer.current)
      const current = useStore.getState()
      if (!current.pageId) return
      try {
        localStorage.setItem(`nb:view:${current.pageId}`, JSON.stringify(current.view))
      } catch {
        /* ignore */
      }
    }
    window.addEventListener('beforeunload', flush)
    return () => {
      unsubscribe()
      window.clearTimeout(viewTimer.current)
      window.removeEventListener('beforeunload', flush)
    }
  }, [])

  // keyboard shortcuts
  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      const state = useStore.getState()
      const mod = event.ctrlKey || event.metaKey
      const key = event.key.toLowerCase()
      const target = event.target as HTMLElement
      const editing =
        target?.isContentEditable ||
        ['INPUT', 'TEXTAREA', 'SELECT'].includes(target?.tagName ?? '')

      if (event.key === 'Escape') {
        if (state.paletteOpen) {
          state.setPalette(false)
          return
        }
        if (state.graphEditId) {
          state.setGraphEdit(null)
          return
        }
        if (editing) {
          ;(document.activeElement as HTMLElement | null)?.blur()
          return
        }
        state.select(null)
        return
      }

      if (mod && key === 'k') {
        event.preventDefault()
        state.setPalette(true)
        return
      }

      if (editing) return

      if (mod && key === 'z') {
        event.preventDefault()
        if (event.shiftKey) state.redo()
        else state.undo()
        return
      }
      if (mod && key === 'y') {
        event.preventDefault()
        state.redo()
        return
      }
      if (mod && key === 'd' && state.selectedId) {
        event.preventDefault()
        state.duplicateBlock(state.selectedId)
        return
      }
      if ((event.key === 'Delete' || event.key === 'Backspace') && state.selectedId) {
        event.preventDefault()
        state.removeBlock(state.selectedId)
        return
      }
      if (mod && event.key === '0') {
        event.preventDefault()
        state.fitPage()
        return
      }
      if (mod && (event.key === '=' || event.key === '+')) {
        event.preventDefault()
        state.zoomBy(1.2)
        return
      }
      if (mod && event.key === '-') {
        event.preventDefault()
        state.zoomBy(1 / 1.2)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const toggleSidebar = (): void => {
    setSidebarOpen((open) => {
      localStorage.setItem('nb:sidebar', open ? '0' : '1')
      return !open
    })
  }

  if (!ready) {
    return (
      <div className="boot">
        <div className="boot-logo" />
        <div className="boot-text">Opening your notebook…</div>
      </div>
    )
  }

  return (
    <div className={`app ${winState.collapsed ? 'collapsed' : ''}`}>
      <TitleBar />
      {!winState.collapsed && (
        <>
          <Toolbar sidebarOpen={sidebarOpen} toggleSidebar={toggleSidebar} />
          <div className="workarea">
            {sidebarOpen && <Sidebar />}
            <CanvasViewport />
          </div>
          <ContextBar />
        </>
      )}
      {winState.clickThrough && (
        <div className="ct-banner">Click-through is on · press Ctrl + Alt + L to interact</div>
      )}
      <GraphDialog />
      <Palette />
    </div>
  )
}
