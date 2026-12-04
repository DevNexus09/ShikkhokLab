import type { ComponentProps, ReactNode } from 'react'
import { cn } from '@/lib/cn'

const variants = {
  ghost: 'text-muted-700 hover:bg-muted-100 hover:text-ink',
  outline: 'border border-line-strong bg-white text-ink hover:bg-muted-50',
  primary: 'bg-primary-600 text-white hover:bg-primary-700',
  accent: 'bg-accent-500 text-ink hover:bg-accent-400',
  danger: 'text-danger-700 hover:bg-danger-50',
}

const sizes = { sm: 'size-11 sm:size-9', md: 'size-11', lg: 'size-13' }

type IconButtonProps = Omit<ComponentProps<'button'>, 'children'> & {
  'aria-label': string
  icon: ReactNode
  variant?: keyof typeof variants
  size?: keyof typeof sizes
}

export function IconButton({
  icon,
  variant = 'ghost',
  size = 'md',
  type = 'button',
  className,
  ...props
}: IconButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-lg transition-colors disabled:cursor-not-allowed disabled:opacity-60 [&_svg]:size-5',
        variants[variant],
        sizes[size],
        className,
      )}
      {...props}
    >
      {icon}
    </button>
  )
}
