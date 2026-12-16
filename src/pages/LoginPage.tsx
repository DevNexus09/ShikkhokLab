import { Link } from 'react-router-dom'
import { BrandPanel } from '@/features/login/BrandPanel'
import { DemoLoginChips } from '@/features/login/DemoLoginChips'
import { LoginForm } from '@/features/login/LoginForm'
import { DEMO_LOGIN } from '@/services/api'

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
          <p className="text-center text-sm text-muted-600">
            New to Shikkhok Lab?{' '}
            <Link
              to="/signup"
              className="font-semibold text-primary-700 underline-offset-4 hover:underline"
            >
              Create an account
            </Link>
          </p>
          {DEMO_LOGIN && <DemoLoginChips />}
        </div>
      </main>
    </div>
  )
}
