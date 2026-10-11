import type { ReactNode } from 'react'

interface PageHeroProps {
  title: ReactNode
  /** 제목 위 작은 분류 라벨 (예: 카테고리 · 태그) */
  kicker?: string
  subtitle?: ReactNode
}

/** 목록 페이지 머리말 — 분류 라벨 + 제목 + 부제 */
function PageHero({ title, kicker, subtitle }: PageHeroProps) {
  return (
    <header className="page-hero">
      {kicker && <p className="page-hero__kicker">{kicker}</p>}
      <h1 className="page-hero__title">{title}</h1>
      {subtitle && <p className="page-hero__subtitle">{subtitle}</p>}
    </header>
  )
}

export default PageHero
