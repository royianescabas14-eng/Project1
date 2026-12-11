export type BlockType = 'text' | 'draw' | 'image' | 'video' | 'graph'

export interface BlockBase {
  id: string
  type: BlockType
  x: number
  y: number
  w: number
  h: number
  z: number
}

export type DrawBg = 'blank' | 'grid' | 'dots' | 'ruled'
export type PenTool = 'pen' | 'highlighter' | 'eraser'

export interface Stroke {
  tool: 'pen' | 'highlighter'
  color: string
  size: number
  /** [x, y, pressure] in block-local coordinates */
  points: number[][]
}

export interface TextBlockData extends BlockBase {
  type: 'text'
  html: string
}

export interface DrawBlockData extends BlockBase {
  type: 'draw'
  strokes: Stroke[]
  bg: DrawBg
}

export interface ImageBlockData extends BlockBase {
  type: 'image'
  asset: string
  caption?: string
}

export interface VideoBlockData extends BlockBase {
  type: 'video'
  asset?: string
  url?: string
}

export type ChartKind = 'bar' | 'line' | 'pie' | 'scatter'

export interface GraphSeries {
  expr: string
  color: string
}

export interface GraphChart {
  kind: ChartKind
  rows: string[][]
}

export interface GraphBlockData extends BlockBase {
  type: 'graph'
  mode: 'function' | 'chart'
  title?: string
  functions: GraphSeries[]
  xMin: number
  xMax: number
  chart: GraphChart
}

export type Block =
  | TextBlockData
  | DrawBlockData
  | ImageBlockData
  | VideoBlockData
  | GraphBlockData

export interface Page {
  id: string
  name: string
  blocks: Block[]
}

export interface Notebook {
  version: number
  id: string
  name: string
  createdAt: number
  updatedAt: number
  pages: Page[]
}

export interface NotebookMeta {
  id: string
  name: string
  updatedAt: number
  pageCount: number
}

export interface WinState {
  alwaysOnTop: boolean
  clickThrough: boolean
  collapsed: boolean
}

export interface View {
  x: number
  y: number
  zoom: number
}

export interface ToolState {
  tool: PenTool
  color: string
  size: number
  bg: DrawBg
}

export const GRAPH_COLORS = ['#e8a33d', '#5ec8b8', '#8f8cf0', '#e0679a', '#7fb5ff', '#c0d35c']

export const INK_COLORS = ['#e8eaed', '#e8a33d', '#e0679a', '#8f8cf0', '#5ec8b8', '#7fb5ff']
export const INK_COLORS_LIGHT = ['#24211c', '#b4761e', '#b03a63', '#5b57c4', '#1f8a7d', '#2f6fb5']
