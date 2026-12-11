import type { VideoBlockData } from '../types'
import { useStore } from '../store'
import { assetUrl, embedUrl, isEmbedUrl } from '../lib/media'

export function VideoBlock({ block }: { block: VideoBlockData }): React.JSX.Element {
  const notebookId = useStore((s) => s.notebook?.id ?? '')

  if (block.url) {
    if (isEmbedUrl(block.url)) {
      return (
        <div className="media-wrap">
          <iframe
            src={embedUrl(block.url)}
            title="Embedded video"
            allow="accelerometer; encrypted-media; picture-in-picture; fullscreen"
            allowFullScreen
          />
        </div>
      )
    }
    return (
      <div className="media-wrap">
        <video src={block.url} controls />
      </div>
    )
  }

  if (!block.asset) {
    return <div className="media-empty">No video</div>
  }

  return (
    <div className="media-wrap">
      <video src={assetUrl(notebookId, block.asset)} controls preload="metadata" />
    </div>
  )
}
