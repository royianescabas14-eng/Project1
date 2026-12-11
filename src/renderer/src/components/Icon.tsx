import type { JSX } from 'react'

const icons: Record<string, JSX.Element> = {
  search: (
    <>
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.6-3.6" />
    </>
  ),
  plus: <path d="M12 5v14M5 12h14" />,
  text: <path d="M5 6h14M12 6v12M9 18h6" />,
  pen: <path d="M4 20l1-4L16 5l3 3L8 19l-4 1z" />,
  image: (
    <>
      <rect x="3" y="4" width="18" height="16" rx="3" />
      <circle cx="8.5" cy="9.5" r="1.5" />
      <path d="m4 17 5-5 4 4 3-3 4 4" />
    </>
  ),
  video: (
    <>
      <rect x="3" y="5" width="13" height="14" rx="3" />
      <path d="m16 10 5-3v10l-5-3" />
    </>
  ),
  chart: (
    <>
      <path d="M4 20V4M4 20h16" />
      <path d="m7 15 4-5 3 3 5-7" />
    </>
  ),
  undo: (
    <>
      <path d="M4 9h9a5 5 0 0 1 0 10H8" />
      <path d="m4 9 4-4M4 9l4 4" />
    </>
  ),
  redo: (
    <>
      <path d="M20 9h-9a5 5 0 0 0 0 10h5" />
      <path d="m20 9-4-4M20 9l-4 4" />
    </>
  ),
  pin: (
    <>
      <path d="M9 3h6l-1 6 4 4v2H6v-2l4-4-1-6z" />
      <path d="M12 15v6" />
    </>
  ),
  eyeOff: (
    <>
      <path d="M3 3l18 18" />
      <path d="M10.6 10.6a2 2 0 0 0 2.8 2.8" />
      <path d="M9.4 5.2A9.7 9.7 0 0 1 21 12c-.7 1.2-1.6 2.3-2.6 3.2M6.2 6.2A10.6 10.6 0 0 0 3 12c2 3.5 5.4 6 9 6 1.3 0 2.6-.3 3.8-.8" />
    </>
  ),
  droplet: <path d="M12 3s6 6.2 6 10a6 6 0 1 1-12 0c0-3.8 6-10 6-10z" />,
  sun: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5 19 19M19 5l-1.5 1.5M6.5 17.5 5 19" />
    </>
  ),
  moon: <path d="M20 14.5A8 8 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5z" />,
  chevronUp: <path d="m6 15 6-6 6 6" />,
  chevronDown: <path d="m6 9 6 6 6-6" />,
  panel: (
    <>
      <rect x="3" y="4" width="18" height="16" rx="3" />
      <path d="M9 4v16" />
    </>
  ),
  x: <path d="M6 6l12 12M18 6 6 18" />,
  minus: <path d="M5 12h14" />,
  trash: (
    <>
      <path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" />
    </>
  ),
  copy: (
    <>
      <rect x="9" y="9" width="12" height="12" rx="2" />
      <path d="M5 15V5a2 2 0 0 1 2-2h8" />
    </>
  ),
  sliders: (
    <>
      <path d="M4 7h10M18 7h2M4 17h2M10 17h10" />
      <circle cx="16" cy="7" r="2" />
      <circle cx="8" cy="17" r="2" />
    </>
  ),
  fit: <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />,
  zoomIn: (
    <>
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.6-3.6M8 11h6M11 8v6" />
    </>
  ),
  zoomOut: (
    <>
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.6-3.6M8 11h6" />
    </>
  ),
  eraser: (
    <>
      <path d="m7 17-3-3a2 2 0 0 1 0-3l7-7a2 2 0 0 1 3 0l4 4a2 2 0 0 1 0 3l-6 6H7z" />
      <path d="M9 20h11" />
    </>
  ),
  highlighter: (
    <>
      <path d="M8 16 15 5l4 2.5-7 11z" />
      <path d="M8 16l-2 5h6" />
      <path d="M16 19h5" />
    </>
  ),
  grid: <path d="M4 4h16v16H4zM4 10h16M4 16h16M10 4v16M16 4v16" />,
  link: (
    <>
      <path d="M10 13a5 5 0 0 0 7 0l2-2a5 5 0 0 0-7-7l-1 1" />
      <path d="M14 11a5 5 0 0 0-7 0l-2 2a5 5 0 0 0 7 7l1-1" />
    </>
  ),
  check: <path d="m4 12 5 5L20 6" />,
  play: <path d="M8 5v14l11-7z" />,
  move: <path d="M12 3v18M3 12h18M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3" />,
  palette: (
    <>
      <path d="M12 3a9 9 0 1 0 0 18c1.5 0 2-1 2-2 0-1.6 1.2-2 2.5-2H18a3 3 0 0 0 3-3 9.4 9.4 0 0 0-9-11z" />
      <circle cx="8" cy="10" r="1" />
      <circle cx="12" cy="7.5" r="1" />
      <circle cx="16" cy="10" r="1" />
    </>
  )
}

export type IconName = keyof typeof icons

export function Icon({
  name,
  size = 16,
  strokeWidth = 1.7,
  className
}: {
  name: IconName
  size?: number
  strokeWidth?: number
  className?: string
}): JSX.Element {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {icons[name]}
    </svg>
  )
}
