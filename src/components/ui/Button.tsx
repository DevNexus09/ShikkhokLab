import { LoaderCircle } from 'lucide-react'
import type { ComponentProps, ReactNode } from 'react'
import { cn } from '@/lib/cn'

const variants = {
  primary: 'bg-primary-600 text-white shadow-soft hover:bg-primary-700',
  secondary: 'bg-primary-50 text-primary-800 hover:bg-primary-100',
  accent: 'bg-accent-500 text-ink shadow-soft hover:bg-accent-400',
  outline: 'border border-line-strong bg-white text-ink hover:bg-muted-50',
  ghost: 'text-ink hover:bg-muted-100',
  danger: 'bg-danger-600 text-white shadow-soft hover:bg-danger-700',
}

const sizes = {
  sm: 'min-h-11 gap-1.5 px-3 text-sm sm:min-h-9',
  md: 'min-h-11 gap-2 px-4 text-[0.95rem]',
  lg: 'min-h-13 gap-2.5 px-6 text-base',
}

export type ButtonVariant = keyof typeof variants

export type ButtonProps = ComponentProps<'button'> & {
  variant?: ButtonVariant
  size?: keyof typeof sizes
  loading?: boolean
  iconLeft?: ReactNode
  iconRight?: ReactNode
}

export function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  iconLeft,
  iconRight,
  disabled,
  type = 'button',
  className,
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cn(
        'inline-flex items-center justify-center rounded-lg font-semibold whitespace-nowrap transition-colors disabled:cursor-not-allowed disabled:opacity-60 [&_svg]:size-[1.1em] [&_svg]:shrink-0',
        variants[variant],
        sizes[size],
        className,
      )}
      {...props}
    >
      {loading ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : iconLeft}
      {children}
      {!loading && iconRight}
    </button>
  )
}
