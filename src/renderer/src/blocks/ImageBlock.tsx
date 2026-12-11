import type { ImageBlockData } from '../types'
import { useStore } from '../store'
import { assetUrl } from '../lib/media'

export function ImageBlock({ block }: { block: ImageBlockData }): React.JSX.Element {
  const notebookId = useStore((s) => s.notebook?.id ?? '')
  return (
    <div className="media-wrap">
      <img
        src={assetUrl(notebookId, block.asset)}
        alt={block.caption || 'Notebook image'}
        draggable={false}
        loading="lazy"
      />
    </div>
  )
}
