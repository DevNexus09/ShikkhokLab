import { ArrowRight } from 'lucide-react'
import { buttonClasses } from '@/lib/button'
import { HeroPreview } from './HeroPreview'
import { Reveal } from './Section'
import { TryDemoButton } from '@/features/landing/TryDemoButton'

export function Hero() {
  return (
    <section aria-labelledby="hero-title" className="overflow-hidden">
      <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 pt-12 pb-16 sm:px-6 sm:pt-16 lg:grid-cols-[1.1fr_1fr] lg:gap-16 lg:px-8 lg:pt-20 lg:pb-24">
        <Reveal>
          <p className="inline-flex rounded-full bg-primary-50 px-3 py-1 text-sm font-semibold text-primary-800">
            For Class 6, 7, 8 maths teachers in Bangladesh
          </p>
          <h1
            id="hero-title"
            className="mt-5 text-4xl leading-[1.08] font-bold tracking-tight text-balance sm:text-5xl lg:text-6xl"
          >
            Check what your class got wrong.{' '}
            <span className="text-primary-700">Practise fixing it.</span> Prove it worked.
          </h1>
          <p lang="bn" className="mt-4 text-lg font-medium text-muted-700 sm:text-xl">
            শ্রেণির ভুল ধারণা খুঁজুন, শোধরানোর অনুশীলন করুন, প্রমাণ দেখান।
          </p>
          <p className="mt-6 max-w-xl text-lg text-muted-700">
            Pilots train in simulators before they fly. Our teachers get no practice, and no view of
            what their class got wrong. Shikkhok Lab gives them both.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <TryDemoButton size="lg">
              Try the demo <ArrowRight aria-hidden="true" />
            </TryDemoButton>
            <a href="#how-it-works" className={buttonClasses('outline', 'lg')}>
              See how it works
            </a>
          </div>
        </Reveal>
        <Reveal delay={2}>
          <HeroPreview />
        </Reveal>
      </div>
    </section>
  )
}
