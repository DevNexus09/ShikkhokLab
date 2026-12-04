import { useState } from 'react'
import { cn } from '@/lib/cn'

const sizes = {
  xs: 'size-7 text-[0.65rem]',
  sm: 'size-8 text-xs',
  md: 'size-10 text-sm',
  lg: 'size-14 text-lg',
}

const palettes = [
  'bg-primary-100 text-primary-800',
  'bg-accent-100 text-accent-800',
  'bg-info-100 text-info-700',
  'bg-danger-100 text-danger-700',
  'bg-muted-200 text-muted-800',
]

function initials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => Array.from(word)[0] ?? '')
    .join('')
    .toUpperCase()
}

function paletteFor(name: string): string {
  const hash = Array.from(name).reduce((sum, ch) => sum + (ch.codePointAt(0) ?? 0), 0)
  return palettes[hash % palettes.length]
}

type AvatarProps = { name: string; src?: string; size?: keyof typeof sizes; className?: string }

export function Avatar({ name, src, size = 'md', className }: AvatarProps) {
  const [failed, setFailed] = useState(false)
  const base = cn(
    'inline-flex shrink-0 items-center justify-center rounded-full font-semibold',
    sizes[size],
    className,
  )

  if (src && !failed) {
    return (
      <img
        src={src}
        alt={name}
        onError={() => setFailed(true)}
        className={cn(base, 'object-cover')}
      />
    )
  }
  return (
    <span role="img" aria-label={name} className={cn(base, paletteFor(name))}>
      <span aria-hidden="true">{initials(name)}</span>
    </span>
  )
}
