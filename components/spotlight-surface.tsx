'use client'

import type { PointerEvent, ReactNode } from 'react'

type SpotlightSurfaceProps = {
  as?: 'article' | 'div'
  className?: string
  children: ReactNode
}

export function SpotlightSurface({ as: Tag = 'article', className = '', children }: SpotlightSurfaceProps) {
  function handlePointerMove(event: PointerEvent<HTMLElement>) {
    const el = event.currentTarget
    const rect = el.getBoundingClientRect()
    el.style.setProperty('--mx', `${event.clientX - rect.left}px`)
    el.style.setProperty('--my', `${event.clientY - rect.top}px`)
  }

  return (
    <Tag className={`frame-surface ${className}`.trim()} onPointerMove={handlePointerMove}>
      {children}
    </Tag>
  )
}
