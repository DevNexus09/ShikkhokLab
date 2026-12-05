import { Link } from 'react-router-dom'
import { LogoMark } from '@/components/layout/Logo'
import { DemoLoginChips } from '@/features/login/DemoLoginChips'
import { LoginForm } from '@/features/login/LoginForm'

function BrandPanel() {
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
          “Find the misconception. Practise the reteach. Prove it worked.”
        </blockquote>
        <figcaption lang="bn" className="mt-4 text-lg text-chalk-text/80">
          ভুল ধারণা খুঁজুন, অনুশীলন করুন, প্রমাণ করুন।
        </figcaption>
      </figure>

      <p className="hidden text-sm text-chalk-text/70 lg:block">
        Class 7 maths · Fractions, decimals and ratio
      </p>
    </aside>
  )
}

export function LoginPage() {
  return (
    <div className="flex min-h-dvh flex-col lg:flex-row">
      <BrandPanel />
      <main
        id="main"
        tabIndex={-1}
        className="flex flex-1 outline-none items-center justify-center px-4 py-8 sm:px-8 lg:py-12"
      >
        <div className="w-full max-w-md space-y-8">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Welcome back</h1>
            <p className="mt-2 text-muted-600">Log in to your teaching lab.</p>
          </div>
          <LoginForm />
          <DemoLoginChips />
        </div>
      </main>
    </div>
  )
}
