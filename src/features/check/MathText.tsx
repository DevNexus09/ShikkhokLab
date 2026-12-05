import { Fragment } from 'react'
import { Fraction } from '@/components/ui/Fraction'

const FRACTION = /(\d+|\?)\/(\d+|\?)/g

/** Renders "1/2 + 1/3" with typeset fractions; the rest stays plain text. */
export function MathText({
  text,
  variant = 'stacked',
}: {
  text: string
  variant?: 'stacked' | 'inline'
}) {
  const parts = text.split(FRACTION)
  // split() with 2 groups yields [text, num, den, text, num, den, ...]
  return parts.map((part, i) =>
    i % 3 === 0 ? (
      <Fragment key={i}>{part}</Fragment>
    ) : i % 3 === 1 ? (
      <Fraction key={i} numerator={part} denominator={parts[i + 1]} variant={variant} />
    ) : null,
  )
}
