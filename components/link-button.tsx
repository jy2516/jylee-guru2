type LinkButtonProps = {
  href: string
  label: string
  variant?: 'solid' | 'outline'
}

export function LinkButton({ href, label, variant = 'solid' }: LinkButtonProps) {
  const isExternal = href.startsWith('http')

  return (
    <a
      className={variant === 'outline' ? 'btn btn-outline' : 'btn'}
      href={href}
      {...(isExternal ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
    >
      <span>{label}</span>
      <span className="arrow" aria-hidden="true">
        {'→'}
      </span>
      {isExternal && <span className="sr-only">(새 창에서 열림)</span>}
    </a>
  )
}
