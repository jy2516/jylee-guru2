'use client'

import Image from 'next/image'
import { ChevronLeft, ChevronRight, X } from 'lucide-react'
import { useRef, useState, type KeyboardEvent, type MouseEvent } from 'react'

export type ProjectImage = {
  src: string
  alt: string
  width: number
  height: number
  // Documents open at reading width and scroll; everything else is fitted to the screen.
  isDocument?: boolean
}

export function ProjectMedia({ images }: { images: ProjectImage[] }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [index, setIndex] = useState<number | null>(null)
  const current = index === null ? null : images[index]
  const hasMany = images.length > 1

  function open(i: number) {
    setIndex(i)
    dialog.current?.showModal()
  }

  function step(delta: number) {
    setIndex((i) => (i === null ? i : (i + delta + images.length) % images.length))
  }

  function handleKeyDown(e: KeyboardEvent) {
    if (!hasMany) return
    if (e.key === 'ArrowLeft') step(-1)
    if (e.key === 'ArrowRight') step(1)
  }

  // Anything outside the picture and the buttons counts as the backdrop.
  function handleClick(e: MouseEvent) {
    if (!(e.target as HTMLElement).closest('img, button')) dialog.current?.close()
  }

  return (
    <>
      <div className="project-media">
        {images.map((image, i) => (
          <button
            key={image.src}
            type="button"
            className="project-thumb"
            onClick={() => open(i)}
            aria-label={`${image.alt} 크게 보기`}
          >
            <Image
              src={image.src.replace('.jpg', '-thumb.webp')}
              alt=""
              fill
              sizes="(max-width: 820px) 100vw, 400px"
              className="project-thumb-img"
            />
          </button>
        ))}
      </div>

      <dialog
        ref={dialog}
        className="lightbox"
        aria-label={current?.alt}
        onClose={() => setIndex(null)}
        onClick={handleClick}
        onKeyDown={handleKeyDown}
      >
        {current && (
          <div key={current.src} className={`lightbox-stage${current.isDocument ? ' is-document' : ''}`}>
            <Image
              src={current.src}
              alt={current.alt}
              width={current.width}
              height={current.height}
              unoptimized
              className="lightbox-img"
            />
          </div>
        )}
        <button
          type="button"
          className="lightbox-btn is-close"
          onClick={() => dialog.current?.close()}
          aria-label="닫기"
        >
          <X aria-hidden="true" />
        </button>
        {hasMany && (
          <>
            <button type="button" className="lightbox-btn is-prev" onClick={() => step(-1)} aria-label="이전 이미지">
              <ChevronLeft aria-hidden="true" />
            </button>
            <button type="button" className="lightbox-btn is-next" onClick={() => step(1)} aria-label="다음 이미지">
              <ChevronRight aria-hidden="true" />
            </button>
          </>
        )}
      </dialog>
    </>
  )
}
