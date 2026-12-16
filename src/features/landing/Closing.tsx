import { ArrowRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Logo } from '@/components/layout/Logo'
import { Reveal } from './Section'
import { TryDemoButton } from '@/features/landing/TryDemoButton'

export function FinalCta() {
  return (
    <section aria-labelledby="cta-title" className="on-dark bg-chalk text-chalk-text">
      <Reveal className="mx-auto max-w-4xl px-4 py-16 text-center sm:px-6 sm:py-20 lg:py-24">
        <h2
          id="cta-title"
          className="text-3xl font-bold tracking-tight text-balance text-white sm:text-4xl"
        >
          Give your teachers a place to practise before the class does.
        </h2>
        <p lang="bn" className="mt-4 text-lg text-chalk-text/85">
          ক্লাসে যাওয়ার আগে অনুশীলন, ক্লাসের পরে প্রমাণ।
        </p>
        <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
          <TryDemoButton variant="accent" size="lg">
            Try the demo <ArrowRight aria-hidden="true" />
          </TryDemoButton>
        </div>
      </Reveal>
    </section>
  )
}

export function LandingFooter() {
  return (
    <footer className="border-t border-line bg-surface">
      <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-10 sm:px-6 md:flex-row md:items-center md:justify-between lg:px-8">
        <Logo />
        <div className="space-y-1 text-sm text-muted-700 md:text-right">
          <p>Built for Class 6, 7, 8 maths: fractions, decimals, ratio.</p>
          <p>
            <Link
              to="/privacy"
              className="inline-flex min-h-11 items-center font-semibold text-primary-700 underline"
            >
              Privacy notice · গোপনীয়তা
            </Link>
          </p>
          <p className="text-muted-600">Prototype: all data shown is sample data.</p>
        </div>
      </div>
    </footer>
  )
}
