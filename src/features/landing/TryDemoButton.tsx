import { ChevronRight } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button, type ButtonProps } from '@/components/ui/Button'
import { Modal } from '@/components/ui/Modal'
import { useRole } from '@/context/useRole'
import { DEMOS } from '@/features/login/demos'

/** Opens a role picker and drops the visitor straight into that demo, skipping login. */
export function TryDemoButton(props: ButtonProps) {
  const [open, setOpen] = useState(false)
  const navigate = useNavigate()
  const { setRole } = useRole()

  return (
    <>
      <Button {...props} onClick={() => setOpen(true)} />
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Try the demo as…"
        description="Pick a role. No sign-up needed, and all data is sample data."
      >
        <ul className="space-y-3">
          {DEMOS.map((d) => (
            <li key={d.role}>
              <button
                type="button"
                onClick={() => {
                  setRole(d.role)
                  navigate(d.to)
                }}
                className="flex min-h-16 w-full items-center gap-3 rounded-xl border border-line bg-white p-4 text-left transition-colors hover:border-primary-300 hover:bg-primary-50"
              >
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold text-ink">{d.label}</span>
                  <span className="block text-sm text-muted-600">{d.hint}</span>
                </span>
                <ChevronRight aria-hidden="true" className="size-5 shrink-0 text-muted-500" />
              </button>
            </li>
          ))}
        </ul>
      </Modal>
    </>
  )
}
