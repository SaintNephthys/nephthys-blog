/* 사이트 공용 라인 아이콘 — 16px 그리드, stroke: currentColor라 문맥 색을 그대로 따른다 */

const base = {
  className: 'icon',
  viewBox: '0 0 16 16',
  'aria-hidden': true,
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.4,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
}

export const IconHome = () => (
  <svg {...base}>
    <path d="M2.5 8.2 8 3.2l5.5 5M4.2 7.4V13h7.6V7.4M6.7 13v-3h2.6v3" />
  </svg>
)

export const IconPosts = () => (
  <svg {...base}>
    <path d="M4 2.5h8v11H4zM6.2 5.5h3.6M6.2 8h3.6M6.2 10.5h2.2" />
  </svg>
)

export const IconFolder = () => (
  <svg {...base}>
    <path d="M2 4.2h4.2l1.4 1.6H14v7.2H2z" />
  </svg>
)

export const IconTag = () => (
  <svg {...base}>
    <path d="M2.7 2.7h5l5.6 5.6-5 5-5.6-5.6z" />
    <circle cx="5.6" cy="5.6" r="0.9" />
  </svg>
)

export const IconBook = () => (
  <svg {...base}>
    <path d="M3.6 2.8h8.8v10.4H3.6zM6 2.8v10.4M8 6h2.8" />
  </svg>
)

export const IconEdit = () => (
  <svg {...base}>
    <path d="M10.6 3.2l2.2 2.2L6 12.2l-3 .8.8-3zM9.4 4.4l2.2 2.2" />
  </svg>
)

export const IconSearch = () => (
  <svg {...base}>
    <circle cx="7" cy="7" r="4.2" />
    <path d="M10.2 10.2 13.5 13.5" />
  </svg>
)

export const IconMenu = () => (
  <svg {...base}>
    <path d="M2.5 4.5h11M2.5 8h11M2.5 11.5h11" />
  </svg>
)

export const IconClose = () => (
  <svg {...base}>
    <path d="M4 4l8 8M12 4l-8 8" />
  </svg>
)

export const IconCalendar = () => (
  <svg {...base}>
    <path d="M2.8 4h10.4v9.2H2.8zM2.8 6.8h10.4M5.5 2.5v3M10.5 2.5v3" />
  </svg>
)

export const IconClock = () => (
  <svg {...base}>
    <circle cx="8" cy="8" r="5.5" />
    <path d="M8 5v3.2l2 1.3" />
  </svg>
)

export const IconRss = () => (
  <svg {...base}>
    <path d="M3.5 7a5.5 5.5 0 0 1 5.5 5.5M3.5 3.5a9 9 0 0 1 9 9" />
    <circle cx="4" cy="12" r="0.6" fill="currentColor" />
  </svg>
)

export const IconGithub = () => (
  <svg className="icon" viewBox="0 0 16 16" aria-hidden="true" fill="currentColor">
    <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0 0 16 8c0-4.42-3.58-8-8-8z" />
  </svg>
)
