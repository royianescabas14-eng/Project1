const EXT_BY_MIME: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/gif': 'gif',
  'image/webp': 'webp',
  'image/avif': 'avif',
  'image/bmp': 'bmp',
  'image/svg+xml': 'svg',
  'video/mp4': 'mp4',
  'video/webm': 'webm',
  'video/quicktime': 'mov',
  'video/x-m4v': 'm4v',
  'video/ogg': 'ogv',
  'audio/mpeg': 'mp3',
  'audio/wav': 'wav',
  'audio/ogg': 'ogg'
}

export function assetUrl(notebookId: string, asset: string): string {
  return `nb://${notebookId}/${encodeURIComponent(asset)}`
}

export async function importFile(notebookId: string, file: File): Promise<string> {
  let path = ''
  try {
    path = window.api.pathForFile(file)
  } catch {
    path = ''
  }
  if (path) return window.api.assets.importPath(notebookId, path)
  const bytes = await file.arrayBuffer()
  const ext =
    EXT_BY_MIME[file.type] ||
    (file.name.includes('.') ? file.name.split('.').pop()!.toLowerCase() : 'png')
  return window.api.assets.importBuffer(notebookId, bytes, ext)
}

export function measureImage(url: string): Promise<{ w: number; h: number }> {
  return new Promise((resolve) => {
    const img = new Image()
    img.onload = () => resolve({ w: img.naturalWidth, h: img.naturalHeight })
    img.onerror = () => resolve({ w: 400, h: 300 })
    img.src = url
  })
}

export function mediaKindOf(file: File): 'image' | 'video' | null {
  if (file.type.startsWith('image/')) return 'image'
  if (file.type.startsWith('video/')) return 'video'
  const ext = file.name.split('.').pop()?.toLowerCase() ?? ''
  if (['png', 'jpg', 'jpeg', 'gif', 'webp', 'avif', 'bmp'].includes(ext)) return 'image'
  if (['mp4', 'webm', 'mov', 'm4v', 'mkv', 'ogv'].includes(ext)) return 'video'
  return null
}

export function isEmbedUrl(url: string): boolean {
  return /youtube\.com|youtu\.be|vimeo\.com/i.test(url)
}

export function embedUrl(url: string): string {
  const yt = /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{6,})/i.exec(url)
  if (yt) return `https://www.youtube.com/embed/${yt[1]}`
  const vimeo = /vimeo\.com\/(\d+)/i.exec(url)
  if (vimeo) return `https://player.vimeo.com/video/${vimeo[1]}`
  return url
}
