import { cn } from '@/lib/cn'

type FractionProps = {
  numerator: number | string
  denominator: number | string
  variant?: 'stacked' | 'inline'
  className?: string
}

/** Screen readers get "1/3"; sighted users get a typeset fraction. */
export function Fraction({
  numerator,
  denominator,
  variant = 'stacked',
  className,
}: FractionProps) {
  const spoken = <span className="sr-only">{`${numerator}/${denominator}`}</span>

  if (variant === 'inline') {
    return (
      <span className={cn('whitespace-nowrap tabular-nums', className)}>
        {spoken}
        <span aria-hidden="true">
          <sup className="text-[0.75em] font-semibold">{numerator}</sup>
          <span className="mx-px">/</span>
          <sub className="text-[0.75em] font-semibold">{denominator}</sub>
        </span>
      </span>
    )
  }

  return (
    <span className={cn('mx-0.5 inline-flex align-middle', className)}>
      {spoken}
      <span
        aria-hidden="true"
        className="inline-flex flex-col items-center leading-none font-semibold tabular-nums"
      >
        <span className="px-1 pb-[0.15em]">{numerator}</span>
        <span className="h-[0.08em] min-h-0.5 w-full rounded-full bg-current" />
        <span className="px-1 pt-[0.15em]">{denominator}</span>
      </span>
    </span>
  )
}
