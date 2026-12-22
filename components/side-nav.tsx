'use client'

import { useEffect, useState } from 'react'

const navItems = [
  { id: 'profile', label: '기본 정보' },
  { id: 'interests', label: '관심사 및 가치관' },
  { id: 'projects', label: '최근 프로젝트 및 활동' },
  { id: 'contact', label: '연락 및 링크' },
]

export function SideNav() {
  const [activeId, setActiveId] = useState('profile')
  const [isOpen, setIsOpen] = useState(false)

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) setActiveId(entry.target.id)
        })
      },
      { rootMargin: '-20% 0px -65% 0px' },
    )
    navItems.forEach(({ id }) => {
      const section = document.getElementById(id)
      if (section) observer.observe(section)
    })
    return () => observer.disconnect()
  }, [])

  function handleLinkClick(id: string) {
    setActiveId(id)
    setIsOpen(false)
  }

  return (
    <>
      <div className="mobile-bar">
        <button
          type="button"
          className="menu-btn"
          aria-expanded={isOpen}
          aria-controls="sideNav"
          onClick={() => setIsOpen((open) => !open)}
        >
          메뉴
        </button>
      </div>
      <nav className={`sidebar${isOpen ? ' open' : ''}`} id="sideNav" aria-label="섹션 이동">
        <ul className="nav-list">
          {navItems.map(({ id, label }) => (
            <li key={id}>
              <a
                className={`nav-link${activeId === id ? ' active' : ''}`}
                href={`#${id}`}
                aria-current={activeId === id ? 'true' : undefined}
                onClick={() => handleLinkClick(id)}
              >
                {label}
              </a>
            </li>
          ))}
        </ul>
      </nav>
    </>
  )
}
