import { useState } from 'react'
import { useStore } from '../store'
import { Icon } from './Icon'

export function Sidebar(): React.JSX.Element {
  const notebooks = useStore((s) => s.notebooks)
  const notebook = useStore((s) => s.notebook)
  const pageId = useStore((s) => s.pageId)
  const openNotebook = useStore((s) => s.openNotebook)
  const createNotebook = useStore((s) => s.createNotebook)
  const renameNotebook = useStore((s) => s.renameNotebook)
  const deleteNotebook = useStore((s) => s.deleteNotebook)
  const setPage = useStore((s) => s.setPage)
  const addPage = useStore((s) => s.addPage)
  const renamePage = useStore((s) => s.renamePage)
  const deletePage = useStore((s) => s.deletePage)

  const [nbRename, setNbRename] = useState<string | null>(null)
  const [newNbName, setNewNbName] = useState<string | null>(null)
  const [pageRename, setPageRename] = useState<string | null>(null)
  const [pageDraft, setPageDraft] = useState('')

  const commitNbRename = (): void => {
    if (nbRename != null && nbRename.trim()) void renameNotebook(nbRename.trim())
    setNbRename(null)
  }

  const commitNewNb = async (): Promise<void> => {
    const name = (newNbName ?? '').trim()
    setNewNbName(null)
    if (name) await createNotebook(name)
  }

  const commitPageRename = (): void => {
    if (pageRename && pageDraft.trim()) renamePage(pageRename, pageDraft.trim())
    setPageRename(null)
  }

  const removeNotebook = (): void => {
    if (!notebook) return
    if (window.confirm(`Delete “${notebook.name}”?\nThe folder is moved to the Recycle Bin.`)) {
      void deleteNotebook(notebook.id)
    }
  }

  return (
    <aside className="sidebar">
      <div className="side-section">
        <div className="side-label">
          <span>Notebook</span>
          <div className="side-actions">
            <button className="tiny-btn" title="Rename notebook" onClick={() => setNbRename(notebook?.name ?? '')}>
              <Icon name="text" size={13} />
            </button>
            <button className="tiny-btn" title="Delete notebook" onClick={removeNotebook}>
              <Icon name="trash" size={13} />
            </button>
          </div>
        </div>

        {nbRename != null ? (
          <input
            className="side-input"
            autoFocus
            value={nbRename}
            onChange={(e) => setNbRename(e.target.value)}
            onBlur={commitNbRename}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commitNbRename()
              if (e.key === 'Escape') setNbRename(null)
            }}
          />
        ) : (
          <select
            className="nb-select"
            value={notebook?.id ?? ''}
            onChange={(e) => void openNotebook(e.target.value)}
          >
            {notebooks.map((n) => (
              <option key={n.id} value={n.id}>
                {n.name}
              </option>
            ))}
          </select>
        )}

        {newNbName != null ? (
          <input
            className="side-input"
            autoFocus
            placeholder="New notebook name"
            value={newNbName}
            onChange={(e) => setNewNbName(e.target.value)}
            onBlur={() => void commitNewNb()}
            onKeyDown={(e) => {
              if (e.key === 'Enter') void commitNewNb()
              if (e.key === 'Escape') setNewNbName(null)
            }}
          />
        ) : (
          <button className="side-new" onClick={() => setNewNbName('')}>
            <Icon name="plus" size={14} />
            New notebook
          </button>
        )}
      </div>

      <div className="side-section pages-section">
        <div className="side-label">
          <span>Pages</span>
          <div className="side-actions">
            <button className="tiny-btn" title="Add page" onClick={addPage}>
              <Icon name="plus" size={14} />
            </button>
          </div>
        </div>

        <div className="page-list">
          {notebook?.pages.map((page) => (
            <div
              key={page.id}
              className={`page-row ${page.id === pageId ? 'active' : ''}`}
              onClick={() => setPage(page.id)}
              onDoubleClick={() => {
                setPageRename(page.id)
                setPageDraft(page.name)
              }}
            >
              <span className="page-ico" />
              {pageRename === page.id ? (
                <input
                  className="page-input"
                  autoFocus
                  value={pageDraft}
                  onClick={(e) => e.stopPropagation()}
                  onChange={(e) => setPageDraft(e.target.value)}
                  onBlur={commitPageRename}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') commitPageRename()
                    if (e.key === 'Escape') setPageRename(null)
                  }}
                />
              ) : (
                <span className="page-name" title="Double-click to rename">
                  {page.name}
                </span>
              )}
              {notebook.pages.length > 1 && (
                <button
                  className="page-del"
                  title="Delete page"
                  onClick={(e) => {
                    e.stopPropagation()
                    if (window.confirm(`Delete page “${page.name}”?`)) deletePage(page.id)
                  }}
                >
                  <Icon name="x" size={12} />
                </button>
              )}
            </div>
          ))}
        </div>
      </div>

      <div className="side-foot">
        <div>
          <kbd>Ctrl</kbd>+<kbd>Alt</kbd>+<kbd>N</kbd> show / hide
        </div>
        <div>
          <kbd>Ctrl</kbd>+<kbd>Alt</kbd>+<kbd>L</kbd> click-through
        </div>
      </div>
    </aside>
  )
}
