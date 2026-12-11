import { compile } from 'mathjs'
import type { GraphBlockData } from '../types'
import { GRAPH_COLORS } from '../types'

export interface GraphTheme {
  fg: string
  muted: string
  grid: string
  panel: string
  bg: string
}

interface Compiled {
  evaluate: (scope: { x: number }) => unknown
}

const cache = new Map<string, Compiled>()

function evaluator(expr: string): Compiled | null {
  const key = expr.trim()
  if (!key) return null
  const hit = cache.get(key)
  if (hit) return hit
  try {
    const c = compile(key) as unknown as Compiled
    cache.set(key, c)
    return c
  } catch {
    return null
  }
}

function evalAt(expr: string, x: number): number {
  const c = evaluator(expr)
  if (!c) return NaN
  try {
    const v = c.evaluate({ x })
    return typeof v === 'number' && Number.isFinite(v) ? v : NaN
  } catch {
    return NaN
  }
}

export function formatNum(n: number): string {
  if (!Number.isFinite(n)) return ''
  const a = Math.abs(n)
  if (a === 0) return '0'
  if (a >= 100000 || a < 0.001) return n.toExponential(1).replace('e+', 'e')
  const digits = a >= 100 ? 0 : a >= 10 ? 1 : 2
  return String(parseFloat(n.toFixed(digits)))
}

function niceTicks(min: number, max: number, count: number): number[] {
  if (!Number.isFinite(min) || !Number.isFinite(max) || min === max) return [min]
  const span = max - min
  const raw = span / Math.max(1, count)
  const mag = Math.pow(10, Math.floor(Math.log10(raw)))
  const norm = raw / mag
  const step = mag * (norm > 5 ? 10 : norm > 2 ? 5 : norm > 1 ? 2 : 1)
  const start = Math.ceil(min / step) * step
  const out: number[] = []
  for (let v = start; v <= max + step * 0.001; v += step) {
    out.push(Math.abs(v) < step * 1e-6 ? 0 : v)
  }
  return out
}

function percentile(sorted: number[], p: number): number {
  if (!sorted.length) return 0
  const i = Math.min(sorted.length - 1, Math.max(0, Math.round((sorted.length - 1) * p)))
  return sorted[i]
}

export function drawGraph(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  block: GraphBlockData,
  theme: GraphTheme,
  hoverX: number | null = null
): void {
  ctx.clearRect(0, 0, width, height)
  ctx.save()
  ctx.font = '11px system-ui, -apple-system, Segoe UI, sans-serif'
  ctx.textBaseline = 'alphabetic'

  const pad = { l: 50, r: 18, t: 16, b: 28 }
  if (block.title) {
    ctx.fillStyle = theme.fg
    ctx.font = '600 12.5px system-ui, -apple-system, Segoe UI, sans-serif'
    ctx.textAlign = 'left'
    ctx.fillText(block.title, pad.l, 14)
    ctx.font = '11px system-ui, -apple-system, Segoe UI, sans-serif'
    pad.t = 30
  }

  if (block.mode === 'chart') {
    drawChart(ctx, width, height, block, theme, pad)
  } else {
    drawFunctions(ctx, width, height, block, theme, pad, hoverX)
  }
  ctx.restore()
}

// ---------------------------------------------------------------------------
// y = f(x)
// ---------------------------------------------------------------------------

function drawFunctions(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  block: GraphBlockData,
  theme: GraphTheme,
  pad: { l: number; r: number; t: number; b: number },
  hoverX: number | null
): void {
  const plotW = Math.max(10, width - pad.l - pad.r)
  const plotH = Math.max(10, height - pad.t - pad.b)
  let xMin = block.xMin
  let xMax = block.xMax
  if (!Number.isFinite(xMin) || !Number.isFinite(xMax) || xMin >= xMax) {
    xMin = -10
    xMax = 10
  }

  const fns = block.functions.filter((f) => f.expr.trim())
  const samples = Math.max(180, Math.min(1400, Math.floor(plotW * 1.6)))
  const series = fns.map((f, i) => {
    const pts: Array<[number, number]> = []
    for (let s = 0; s <= samples; s++) {
      const x = xMin + ((xMax - xMin) * s) / samples
      const y = evalAt(f.expr, x)
      if (Number.isFinite(y)) pts.push([x, y])
    }
    return { expr: f.expr, color: f.color || GRAPH_COLORS[i % GRAPH_COLORS.length], pts }
  })

  const allY = series
    .flatMap((s) => s.pts.map((p) => p[1]))
    .filter((v) => Number.isFinite(v) && Math.abs(v) < 1e8)
    .sort((a, b) => a - b)
  let yMin = allY.length ? percentile(allY, 0.005) : -1
  let yMax = allY.length ? percentile(allY, 0.995) : 1
  if (!(yMax > yMin)) {
    const mid = (yMax + yMin) / 2 || 0
    yMin = mid - 1
    yMax = mid + 1
  }
  const yPad = (yMax - yMin) * 0.1 || 1
  yMin -= yPad
  yMax += yPad

  const X = (x: number): number => pad.l + ((x - xMin) / (xMax - xMin)) * plotW
  const Y = (y: number): number => pad.t + ((yMax - y) / (yMax - yMin)) * plotH

  // grid
  ctx.strokeStyle = theme.grid
  ctx.lineWidth = 1
  ctx.fillStyle = theme.muted
  ctx.textAlign = 'center'
  const xTicks = niceTicks(xMin, xMax, Math.max(2, Math.floor(plotW / 90)))
  for (const t of xTicks) {
    const px = X(t)
    ctx.beginPath()
    ctx.moveTo(px, pad.t)
    ctx.lineTo(px, pad.t + plotH)
    ctx.stroke()
    ctx.fillText(formatNum(t), px, pad.t + plotH + 15)
  }
  ctx.textAlign = 'right'
  const yTicks = niceTicks(yMin, yMax, Math.max(2, Math.floor(plotH / 55)))
  for (const t of yTicks) {
    const py = Y(t)
    ctx.beginPath()
    ctx.moveTo(pad.l, py)
    ctx.lineTo(pad.l + plotW, py)
    ctx.stroke()
    ctx.fillText(formatNum(t), pad.l - 7, py + 3.5)
  }

  // axes
  ctx.strokeStyle = theme.muted
  ctx.globalAlpha = 0.75
  if (xMin <= 0 && xMax >= 0) {
    ctx.beginPath()
    ctx.moveTo(X(0), pad.t)
    ctx.lineTo(X(0), pad.t + plotH)
    ctx.stroke()
  }
  if (yMin <= 0 && yMax >= 0) {
    ctx.beginPath()
    ctx.moveTo(pad.l, Y(0))
    ctx.lineTo(pad.l + plotW, Y(0))
    ctx.stroke()
  }
  ctx.globalAlpha = 1

  // curves
  ctx.save()
  ctx.beginPath()
  ctx.rect(pad.l, pad.t, plotW, plotH)
  ctx.clip()
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'
  for (const s of series) {
    if (!s.pts.length) continue
    ctx.strokeStyle = s.color
    ctx.lineWidth = 2
    ctx.beginPath()
    let started = false
    for (const [x, y] of s.pts) {
      const px = X(x)
      const py = Y(y)
      if (!Number.isFinite(px) || !Number.isFinite(py) || Math.abs(py) > 1e6) {
        started = false
        continue
      }
      if (!started) {
        ctx.moveTo(px, py)
        started = true
      } else {
        ctx.lineTo(px, py)
      }
    }
    ctx.stroke()
  }
  ctx.restore()

  // legend
  if (series.length > 1) {
    let lx = pad.l + 8
    const ly = pad.t + 8
    for (const s of series) {
      const label = s.expr.length > 22 ? `${s.expr.slice(0, 21)}…` : s.expr
      ctx.font = '10.5px system-ui, -apple-system, Segoe UI, sans-serif'
      const tw = ctx.measureText(label).width
      ctx.fillStyle = theme.panel
      ctx.globalAlpha = 0.85
      ctx.beginPath()
      ctx.roundRect(lx - 4, ly - 9, tw + 20, 16, 4)
      ctx.fill()
      ctx.globalAlpha = 1
      ctx.fillStyle = s.color
      ctx.beginPath()
      ctx.arc(lx + 2, ly - 1, 3.2, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = theme.muted
      ctx.textAlign = 'left'
      ctx.fillText(label, lx + 9, ly + 3)
      lx += tw + 26
      if (lx > pad.l + plotW - 40) break
    }
  }

  // hover crosshair
  if (hoverX != null && hoverX >= xMin && hoverX <= xMax) {
    const px = X(hoverX)
    ctx.strokeStyle = theme.muted
    ctx.globalAlpha = 0.55
    ctx.setLineDash([3, 3])
    ctx.beginPath()
    ctx.moveTo(px, pad.t)
    ctx.lineTo(px, pad.t + plotH)
    ctx.stroke()
    ctx.setLineDash([])
    ctx.globalAlpha = 1

    const rows: Array<{ color: string; text: string }> = [
      { color: theme.muted, text: `x = ${formatNum(hoverX)}` }
    ]
    for (const s of series) {
      const y = evalAt(s.expr, hoverX)
      if (!Number.isFinite(y)) continue
      const py = Y(y)
      if (py < pad.t || py > pad.t + plotH) continue
      ctx.fillStyle = s.color
      ctx.beginPath()
      ctx.arc(px, py, 3.5, 0, Math.PI * 2)
      ctx.fill()
      rows.push({ color: s.color, text: `y = ${formatNum(y)}` })
    }
    if (rows.length > 1) {
      const boxW = 96
      const boxH = rows.length * 15 + 8
      let bx = px + 10
      if (bx + boxW > pad.l + plotW) bx = px - boxW - 10
      const by = pad.t + 6
      ctx.fillStyle = theme.panel
      ctx.globalAlpha = 0.94
      ctx.beginPath()
      ctx.roundRect(bx, by, boxW, boxH, 6)
      ctx.fill()
      ctx.globalAlpha = 1
      ctx.strokeStyle = theme.grid
      ctx.stroke()
      rows.forEach((row, i) => {
        ctx.fillStyle = row.color
        ctx.textAlign = 'left'
        ctx.fillText(row.text, bx + 10, by + 16 + i * 15)
      })
    }
  }

  if (!fns.length) {
    ctx.fillStyle = theme.muted
    ctx.textAlign = 'center'
    ctx.fillText('Add a function like y = sin(x)', pad.l + plotW / 2, pad.t + plotH / 2)
  }
}

// ---------------------------------------------------------------------------
// charts
// ---------------------------------------------------------------------------

interface ParsedChart {
  labels: string[]
  values: number[]
  name: string
}

export function graphXAt(block: GraphBlockData, width: number, localX: number): number | null {
  const plotLeft = 50
  const plotRight = 18
  const plotW = Math.max(10, width - plotLeft - plotRight)
  const t = (localX - plotLeft) / plotW
  if (t < 0 || t > 1) return null
  const span = block.xMax - block.xMin
  if (!(span > 0)) return null
  return block.xMin + t * span
}

export function parseChart(rows: string[][]): ParsedChart {
  const cleaned = rows.filter((r) => r.some((c) => (c ?? '').trim() !== ''))
  if (!cleaned.length) return { labels: [], values: [], name: 'Value' }
  const numeric = (v: string | undefined): boolean =>
    v != null && v.trim() !== '' && Number.isFinite(parseFloat(v.replace(',', '.')))
  let start = 0
  let name = 'Value'
  if (!numeric(cleaned[0][1])) {
    // first row is a header such as "Day, Hours"
    name = cleaned[0][1]?.trim() || 'Value'
    start = 1
  }
  const body = cleaned.slice(start)
  const labels = body.map((r, i) => (r[0] ?? '').trim() || `Item ${i + 1}`)
  const values = body.map((r) => {
    const v = parseFloat((r[1] ?? '').replace(',', '.'))
    return Number.isFinite(v) ? v : 0
  })
  return { labels, values, name }
}

function drawChart(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  block: GraphBlockData,
  theme: GraphTheme,
  pad: { l: number; r: number; t: number; b: number }
): void {
  const { labels, values, name } = parseChart(block.chart.rows)
  if (!values.length) {
    ctx.fillStyle = theme.muted
    ctx.textAlign = 'center'
    ctx.fillText('Add rows like “Apples, 12”', pad.l + (width - pad.l - pad.r) / 2, height / 2)
    return
  }

  if (block.chart.kind === 'pie') {
    drawPie(ctx, width, height, labels, values, theme, pad)
    return
  }

  const plotW = Math.max(10, width - pad.l - pad.r)
  const plotH = Math.max(10, height - pad.t - pad.b)
  const kind = block.chart.kind
  let yMin = 0
  let yMax = Math.max(1, ...values)
  if (kind === 'line' || kind === 'scatter') {
    yMin = Math.min(0, ...values)
    yMax = Math.max(...values)
    if (yMin === yMax) {
      yMin -= 1
      yMax += 1
    }
  }
  const yPad = (yMax - yMin) * 0.12
  yMax += yPad
  const Y = (v: number): number => pad.t + ((yMax - v) / (yMax - yMin)) * plotH
  const band = plotW / values.length

  ctx.fillStyle = theme.muted
  ctx.font = '11px system-ui, -apple-system, Segoe UI, sans-serif'
  ctx.strokeStyle = theme.grid
  ctx.textAlign = 'right'
  const ticks = niceTicks(yMin, yMax, Math.max(2, Math.floor(plotH / 50)))
  for (const t of ticks) {
    const py = Y(t)
    ctx.beginPath()
    ctx.moveTo(pad.l, py)
    ctx.lineTo(pad.l + plotW, py)
    ctx.stroke()
    ctx.fillText(formatNum(t), pad.l - 7, py + 3.5)
  }
  ctx.strokeStyle = theme.muted
  ctx.beginPath()
  ctx.moveTo(pad.l, Y(Math.max(yMin, 0)))
  ctx.lineTo(pad.l + plotW, Y(Math.max(yMin, 0)))
  ctx.stroke()

  ctx.textAlign = 'center'
  const labelStep = Math.max(1, Math.ceil(values.length / Math.max(2, Math.floor(plotW / 70))))
  labels.forEach((label, i) => {
    if (i % labelStep !== 0) return
    const short = label.length > 9 ? `${label.slice(0, 8)}…` : label
    ctx.fillStyle = theme.muted
    ctx.fillText(short, pad.l + band * i + band / 2, pad.t + plotH + 16)
  })

  if (kind === 'bar') {
    const bw = Math.min(46, band * 0.6)
    values.forEach((v, i) => {
      const x = pad.l + band * i + (band - bw) / 2
      const top = Y(Math.max(0, v))
      const bottom = Y(Math.min(0, v))
      const h = Math.max(1, bottom - top)
      ctx.fillStyle = GRAPH_COLORS[i % GRAPH_COLORS.length]
      ctx.beginPath()
      ctx.roundRect(x, top, bw, h, [Math.min(4, bw / 2), Math.min(4, bw / 2), 0, 0])
      ctx.fill()
      ctx.fillStyle = theme.fg
      ctx.font = '10px system-ui, -apple-system, Segoe UI, sans-serif'
      ctx.fillText(formatNum(v), x + bw / 2, top - 4)
    })
  } else {
    const pts = values.map((v, i) => [pad.l + band * i + band / 2, Y(v)] as const)
    if (kind === 'line') {
      ctx.strokeStyle = GRAPH_COLORS[1]
      ctx.lineWidth = 2
      ctx.beginPath()
      pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)))
      ctx.stroke()
    }
    pts.forEach(([x, y], i) => {
      ctx.fillStyle = GRAPH_COLORS[i % GRAPH_COLORS.length]
      ctx.beginPath()
      ctx.arc(x, y, kind === 'scatter' ? 4.5 : 3.5, 0, Math.PI * 2)
      ctx.fill()
      if (kind === 'scatter') {
        ctx.strokeStyle = theme.panel
        ctx.lineWidth = 1.5
        ctx.stroke()
      }
    })
  }

  // series name
  if (name !== 'Value') {
    ctx.fillStyle = theme.muted
    ctx.textAlign = 'left'
    ctx.font = '10px system-ui, -apple-system, Segoe UI, sans-serif'
    ctx.fillText(name, pad.l, pad.t - 2)
  }
}

function drawPie(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  labels: string[],
  values: number[],
  theme: GraphTheme,
  pad: { l: number; r: number; t: number; b: number }
): void {
  const total = values.reduce((a, b) => a + Math.max(0, b), 0) || 1
  const legendW = Math.min(150, Math.max(90, width * 0.34))
  const plotW = width - pad.l - pad.r - legendW
  const cx = pad.l + plotW / 2
  const cy = pad.t + (height - pad.t - pad.b) / 2
  const radius = Math.max(24, Math.min(plotW, height - pad.t - pad.b) / 2 - 12)
  let angle = -Math.PI / 2
  values.forEach((v, i) => {
    const slice = (Math.max(0, v) / total) * Math.PI * 2
    ctx.fillStyle = GRAPH_COLORS[i % GRAPH_COLORS.length]
    ctx.beginPath()
    ctx.moveTo(cx, cy)
    ctx.arc(cx, cy, radius, angle, angle + slice)
    ctx.closePath()
    ctx.fill()
    angle += slice
  })
  ctx.strokeStyle = theme.bg
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.arc(cx, cy, radius, 0, Math.PI * 2)
  ctx.stroke()

  let ly = cy - Math.min(values.length, 8) * 9
  const lx = cx + radius + 22
  ctx.font = '10.5px system-ui, -apple-system, Segoe UI, sans-serif'
  values.forEach((v, i) => {
    if (i >= 8) return
    ctx.fillStyle = GRAPH_COLORS[i % GRAPH_COLORS.length]
    ctx.fillRect(lx, ly - 7, 8, 8)
    ctx.fillStyle = theme.muted
    ctx.textAlign = 'left'
    const pct = Math.round((Math.max(0, v) / total) * 100)
    const label = labels[i] ?? ''
    const short = label.length > 12 ? `${label.slice(0, 11)}…` : label
    ctx.fillText(`${short}  ${pct}%`, lx + 13, ly)
    ly += 18
  })
}
