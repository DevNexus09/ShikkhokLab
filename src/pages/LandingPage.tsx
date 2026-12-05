import { Audience } from '@/features/landing/Audience'
import { FinalCta, LandingFooter } from '@/features/landing/Closing'
import { Features } from '@/features/landing/Features'
import { Hero } from '@/features/landing/Hero'
import { HowItWorks } from '@/features/landing/HowItWorks'
import { LandingHeader } from '@/features/landing/LandingHeader'
import { Pricing } from '@/features/landing/Pricing'
import { ProblemStrip } from '@/features/landing/ProblemStrip'
import { Sdg } from '@/features/landing/Sdg'

export function LandingPage() {
  return (
    <>
      <LandingHeader />
      <main id="main" tabIndex={-1} className="outline-none">
        <Hero />
        <ProblemStrip />
        <HowItWorks />
        <Features />
        <Audience />
        <Pricing />
        <Sdg />
        <FinalCta />
      </main>
      <LandingFooter />
    </>
  )
}
