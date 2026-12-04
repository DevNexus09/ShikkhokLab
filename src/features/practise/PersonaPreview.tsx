import type { Misconception, Persona, PersonaId } from '@/types'
import { StudentAvatar } from './avatars/StudentAvatar'

type PersonaPreviewProps = {
  personas: Persona[]
  seats: Partial<Record<PersonaId, string>>
  bank: Misconception[]
}

export function PersonaPreview({ personas, seats, bank }: PersonaPreviewProps) {
  return (
    <div>
      <h3 className="mb-3 text-sm font-semibold">Your class today</h3>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {personas.map((p) => {
          const m = bank.find((b) => b.id === seats[p.id])
          return (
            <li
              key={p.id}
              className="flex flex-col items-center gap-1.5 rounded-xl border border-line bg-white p-3 text-center"
            >
              <StudentAvatar persona={p.id} className="size-16" />
              <p className="font-semibold">
                {p.name.en}{' '}
                <span lang="bn" className="text-sm font-normal text-muted-600">
                  {p.name.bn}
                </span>
              </p>
              <p className="text-xs text-muted-600">{p.archetype}</p>
              {m ? (
                <span
                  title={m.title.en}
                  className="rounded-md bg-danger-50 px-1.5 py-0.5 text-xs font-semibold text-danger-700"
                >
                  {m.id}
                  <span className="sr-only">: {m.title.en}</span>
                </span>
              ) : (
                <span className="rounded-md bg-success-50 px-1.5 py-0.5 text-xs font-semibold text-success-700">
                  Secure
                </span>
              )}
            </li>
          )
        })}
      </ul>
    </div>
  )
}
