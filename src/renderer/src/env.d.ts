/// <reference types="vite/client" />

import type { Notebook, NotebookMeta, WinState } from './types'

declare global {
  interface Window {
    api: {
      win: {
        setOpacity(value: number): Promise<void>
        setAlwaysOnTop(value: boolean): Promise<void>
        setClickThrough(value: boolean): Promise<void>
        collapse(value: boolean): Promise<void>
        setBackground(color: string): Promise<void>
        hide(): Promise<void>
        state(): Promise<WinState>
        onState(cb: (state: WinState) => void): () => void
      }
      nb: {
        list(): Promise<NotebookMeta[]>
        create(name: string): Promise<Notebook>
        load(id: string): Promise<Notebook>
        save(id: string, data: unknown): Promise<boolean>
        rename(id: string, name: string): Promise<boolean>
        remove(id: string): Promise<boolean>
      }
      assets: {
        pick(kind: 'image' | 'video' | 'any'): Promise<string[]>
        importPath(id: string, path: string): Promise<string>
        importBuffer(id: string, bytes: ArrayBuffer, ext: string): Promise<string>
      }
      pathForFile(file: File): string
      openExternal(url: string): Promise<void>
    }
  }
}

export {}
