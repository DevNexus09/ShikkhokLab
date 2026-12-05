import { Link } from 'react-router-dom'
import { LogoMark } from '@/components/layout/Logo'

export function BrandPanel() {
  return (
    <aside className="on-dark bg-chalk text-chalk-text lg:flex lg:w-1/2 lg:flex-col lg:justify-between lg:p-12">
      <Link
        to="/"
        className="flex items-center gap-2.5 rounded-lg px-4 py-3 lg:p-0"
        aria-label="Shikkhok Lab home"
      >
        <LogoMark />
        <span className="font-display text-lg font-bold tracking-tight">Shikkhok Lab</span>
      </Link>

      <figure className="hidden max-w-md lg:block">
        <blockquote className="font-display text-3xl leading-snug font-semibold">
          “Check for misconceptions. Practise the reteach. Prove it worked.”
        </blockquote>
        <figcaption lang="bn" className="mt-4 text-lg text-chalk-text/80">
          ভুল ধারণা খুঁজুন, অনুশীলন করুন, প্রমাণ করুন।
        </figcaption>
      </figure>

      <p className="hidden text-sm text-chalk-text/70 lg:block">
        Class 6, 7, 8 maths · Fractions, decimals and ratio
      </p>
    </aside>
  )
}
