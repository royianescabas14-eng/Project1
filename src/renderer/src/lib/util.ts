export const clamp = (v: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, v))

export function stripHtml(html: string): string {
  const div = document.createElement('div')
  div.innerHTML = html
  return (div.textContent || '').replace(/\s+/g, ' ').trim()
}

export function screenToWorld(
  clientX: number,
  clientY: number,
  rect: DOMRect,
  view: { x: number; y: number; zoom: number }
): { x: number; y: number } {
  return {
    x: (clientX - rect.left - view.x) / view.zoom,
    y: (clientY - rect.top - view.y) / view.zoom
  }
}

export function abbreviate(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text
}
