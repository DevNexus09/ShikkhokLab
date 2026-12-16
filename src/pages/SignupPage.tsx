import { Link } from 'react-router-dom'
import { BrandPanel } from '@/features/login/BrandPanel'
import { SignupForm } from '@/features/login/SignupForm'
import { DEMO_CODE } from '@/services/api'

export function SignupPage() {
  return (
    <div className="flex min-h-dvh flex-col lg:flex-row">
      <BrandPanel />
      <main
        id="main"
        tabIndex={-1}
        className="flex flex-1 items-center justify-center px-4 py-8 outline-none sm:px-8 lg:py-12"
      >
        <div className="w-full max-w-md space-y-8">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Create your account</h1>
            <p className="mt-2 text-muted-600">
              Set up your teaching lab in a minute.
              {DEMO_CODE && ' This is a demo, so nothing is saved.'}
            </p>
          </div>
          <SignupForm />
          <p className="text-center text-sm text-muted-600">
            Already have an account?{' '}
            <Link
              to="/login"
              className="font-semibold text-primary-700 underline-offset-4 hover:underline"
            >
              Log in
            </Link>
          </p>
        </div>
      </main>
    </div>
  )
}
