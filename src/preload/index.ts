import { contextBridge, ipcRenderer, webUtils } from 'electron'

const api = {
  win: {
    setOpacity: (value: number) => ipcRenderer.invoke('win:opacity', value),
    setAlwaysOnTop: (value: boolean) => ipcRenderer.invoke('win:ontop', value),
    setClickThrough: (value: boolean) => ipcRenderer.invoke('win:clickthrough', value),
    collapse: (value: boolean) => ipcRenderer.invoke('win:collapse', value),
    setBackground: (color: string) => ipcRenderer.invoke('win:bg', color),
    hide: () => ipcRenderer.invoke('win:hide'),
    state: () => ipcRenderer.invoke('win:state'),
    onState: (cb: (state: WinState) => void) => {
      const handler = (_e: unknown, state: WinState): void => cb(state)
      ipcRenderer.on('win:state', handler)
      return () => ipcRenderer.removeListener('win:state', handler)
    }
  },
  nb: {
    list: () => ipcRenderer.invoke('nb:list'),
    create: (name: string) => ipcRenderer.invoke('nb:create', name),
    load: (id: string) => ipcRenderer.invoke('nb:load', id),
    save: (id: string, data: unknown) => ipcRenderer.invoke('nb:save', id, data),
    rename: (id: string, name: string) => ipcRenderer.invoke('nb:rename', id, name),
    remove: (id: string) => ipcRenderer.invoke('nb:remove', id)
  },
  assets: {
    pick: (kind: 'image' | 'video' | 'any') => ipcRenderer.invoke('assets:pick', kind),
    importPath: (id: string, path: string) => ipcRenderer.invoke('assets:importPath', id, path),
    importBuffer: (id: string, bytes: ArrayBuffer, ext: string) =>
      ipcRenderer.invoke('assets:importBuffer', id, bytes, ext)
  },
  pathForFile: (file: File) => webUtils.getPathForFile(file),
  openExternal: (url: string) => ipcRenderer.invoke('app:openExternal', url)
}

export interface WinState {
  alwaysOnTop: boolean
  clickThrough: boolean
  collapsed: boolean
}

contextBridge.exposeInMainWorld('api', api)

export type Api = typeof api
