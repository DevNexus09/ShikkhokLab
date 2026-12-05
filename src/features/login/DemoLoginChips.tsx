import { useNavigate } from 'react-router-dom'
import { useRole } from '@/context/useRole'
import { DEMOS } from './demos'

export function DemoLoginChips() {
  const navigate = useNavigate()
  const { setRole } = useRole()
  return (
    <section
      aria-labelledby="demo-login"
      className="rounded-xl border border-dashed border-line-strong p-4"
    >
      <h2 id="demo-login" className="text-sm font-semibold">
        Quick demo login
      </h2>
      <p className="mt-0.5 text-sm text-muted-600">Skip the form and jump in as:</p>
      <div className="mt-3 flex flex-wrap gap-2">
        {DEMOS.map((d) => (
          <button
            key={d.role}
            type="button"
            onClick={() => {
              setRole(d.role)
              navigate(d.to)
            }}
            className="min-h-11 rounded-full border border-primary-200 bg-primary-50 px-4 text-sm font-medium text-primary-800 transition-colors hover:bg-primary-100"
          >
            {d.label}
          </button>
        ))}
      </div>
    </section>
  )
}
