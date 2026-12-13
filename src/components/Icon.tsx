export function Icon({
  name,
  size = 18,
}: {
  name: 'upload' | 'rotate' | 'reset' | 'sun' | 'studio' | 'arrow' | 'pause' | 'check' | 'person' | 'plus' | 'shuffle' | 'trash'
  size?: number
}) {
  const paths = {
    upload: (
      <>
        <path d="M12 16V3m-5 5 5-5 5 5M4 15v5h16v-5" />
      </>
    ),
    rotate: (
      <>
        <path d="M20 8a8 8 0 1 0 0 8M20 3v5h-5" />
      </>
    ),
    reset: (
      <>
        <path d="M4 10a8 8 0 1 1 1 7M4 4v6h6" />
      </>
    ),
    sun: (
      <>
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1" />
      </>
    ),
    studio: (
      <>
        <path d="m12 3 9 5v9l-9 5-9-5V8l9-5ZM3 8l9 5 9-5m-9 5v9" />
      </>
    ),
    arrow: <path d="M5 12h14m-5-5 5 5-5 5" />,
    pause: (
      <>
        <path d="M8 5v14M16 5v14" />
      </>
    ),
    check: <path d="m5 12 4 4L19 6" />,
    plus: <path d="M12 5v14M5 12h14" />,
    shuffle: <path d="M4 7h4l8 10h4m-16 0h4l2.2-2.8M13.8 9.8 16 7h4M18 5l2 2-2 2m0 6 2 2-2 2" />,
    trash: <path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6m4-6v6" />,
    person: (
      <>
        <circle cx="12" cy="4.5" r="2.5" />
        <path d="m5.5 14 2-5h9l2 5M9 9v7l-1 6m7-13v7l1 6m-7-6h6" />
      </>
    ),
  }
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {paths[name]}
    </svg>
  )
}
