import { useState } from 'react'
import type { ChartKind, GraphBlockData } from '../types'
import { GRAPH_COLORS } from '../types'
import { useStore } from '../store'
import { Icon } from './Icon'

function GraphEditor({ id }: { id: string }): React.JSX.Element | null {
  const block = useStore(
    (s) => s.notebook?.pages.flatMap((p) => p.blocks).find((b) => b.id === id) as GraphBlockData | undefined
  )
  const updateBlock = useStore((s) => s.updateBlock)
  const removeBlock = useStore((s) => s.removeBlock)
  const setGraphEdit = useStore((s) => s.setGraphEdit)

  const [mode, setMode] = useState<'function' | 'chart'>(block?.mode ?? 'function')
  const [title, setTitle] = useState(block?.title ?? '')
  const [fnText, setFnText] = useState((block?.functions ?? []).map((f) => f.expr).join('\n'))
  const [xMin, setXMin] = useState(String(block?.xMin ?? -10))
  const [xMax, setXMax] = useState(String(block?.xMax ?? 10))
  const [chartKind, setChartKind] = useState<ChartKind>(block?.chart.kind ?? 'bar')
  const [rowsText, setRowsText] = useState(
    (block?.chart.rows ?? []).map((r) => r.join(', ')).join('\n')
  )

  if (!block) return null

  const close = (): void => setGraphEdit(null)

  const save = (): void => {
    const lines = fnText
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean)
    const functions = lines.map((expr, i) => ({
      expr,
      color: GRAPH_COLORS[i % GRAPH_COLORS.length]
    }))
    const min = parseFloat(xMin)
    const max = parseFloat(xMax)
    const rows = rowsText
      .split('\n')
      .map((line) => line.split(',').map((cell) => cell.trim()))
      .filter((row) => row.some((cell) => cell !== ''))
    updateBlock(
      id,
      {
        mode,
        title: title.trim() || undefined,
        functions: functions.length ? functions : block.functions,
        xMin: Number.isFinite(min) ? min : block.xMin,
        xMax: Number.isFinite(max) && max > (Number.isFinite(min) ? min : block.xMin) ? max : block.xMax,
        chart: { kind: chartKind, rows }
      },
      { history: true }
    )
    close()
  }

  const lineCount = fnText.split('\n').filter((l) => l.trim()).length

  return (
    <div className="modal-backdrop" onClick={close}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <div>
            <div className="modal-title">Graph</div>
            <div className="modal-sub">Plot functions or chart a small table of values.</div>
          </div>
          <button className="icon-btn" onClick={close} title="Close">
            <Icon name="x" />
          </button>
        </div>

        <div className="segmented">
          <button className={mode === 'function' ? 'on' : ''} onClick={() => setMode('function')}>
            y = f(x)
          </button>
          <button className={mode === 'chart' ? 'on' : ''} onClick={() => setMode('chart')}>
            Data chart
          </button>
        </div>

        <label className="field">
          <span>Title (optional)</span>
          <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Untitled graph" />
        </label>

        {mode === 'function' ? (
          <>
            <div className="field">
              <span>Functions — one per line, use x</span>
              <textarea
                className="code-area"
                value={fnText}
                onChange={(e) => setFnText(e.target.value)}
                placeholder={'sin(x)\nx^2 / 6 - 3'}
              />
              <div className="fn-legend">
                {Array.from({ length: Math.min(lineCount, 6) }).map((_, i) => (
                  <span key={i} className="fn-dot" style={{ background: GRAPH_COLORS[i % GRAPH_COLORS.length] }} />
                ))}
                <span className="fn-help">Try sin(x), x^2, 1/x, sqrt(x), abs(x)</span>
              </div>
            </div>
            <div className="grid-2">
              <label className="field">
                <span>x min</span>
                <input value={xMin} onChange={(e) => setXMin(e.target.value)} />
              </label>
              <label className="field">
                <span>x max</span>
                <input value={xMax} onChange={(e) => setXMax(e.target.value)} />
              </label>
            </div>
            <div className="field-hint">Y range is chosen automatically — hover the plot to read values.</div>
          </>
        ) : (
          <>
            <label className="field">
              <span>Chart type</span>
              <div className="segmented">
                {(['bar', 'line', 'pie', 'scatter'] as ChartKind[]).map((kind) => (
                  <button
                    key={kind}
                    className={chartKind === kind ? 'on' : ''}
                    onClick={() => setChartKind(kind)}
                  >
                    {kind[0].toUpperCase() + kind.slice(1)}
                  </button>
                ))}
              </div>
            </label>
            <label className="field">
              <span>Rows — label, value (one per line)</span>
              <textarea
                className="code-area"
                value={rowsText}
                onChange={(e) => setRowsText(e.target.value)}
                placeholder={'Apples, 12\nPears, 8\nPlums, 15'}
              />
            </label>
          </>
        )}

        <div className="modal-actions">
          <button
            className="btn danger-ghost"
            onClick={() => {
              removeBlock(id)
              close()
            }}
          >
            Delete
          </button>
          <span className="modal-spacer" />
          <button className="btn ghost" onClick={close}>
            Cancel
          </button>
          <button className="btn accent" onClick={save}>
            Save graph
          </button>
        </div>
      </div>
    </div>
  )
}

export function GraphDialog(): React.JSX.Element | null {
  const id = useStore((s) => s.graphEditId)
  if (!id) return null
  return <GraphEditor key={id} id={id} />
}
