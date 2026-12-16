import { cn } from '@/lib/cn'
import type { Bilingual, KnowledgeState, Persona, PersonaId, Seats } from '@/types'
import { StudentDesk } from './StudentDesk'

type DeskRowProps = {
  personas: Persona[]
  seats: Seats
  knowledge: Record<PersonaId, KnowledgeState>
  bubbles: Partial<Record<PersonaId, Bilingual>>
  typing: PersonaId | null
  speaking: PersonaId | null
}

/** Scroll-snap strip on mobile, 3+2 grid on tablet, one row of five on desktop. */
export function DeskRow({ personas, seats, knowledge, bubbles, typing, speaking }: DeskRowProps) {
  return (
    <section aria-label="Students">
      {/* Focusable so keyboard users can scroll the strip on mobile (arrow keys). */}
      <ul
        tabIndex={0}
        className="-mx-3 flex snap-x snap-mandatory gap-3 overflow-x-auto px-3 pb-2 md:mx-0 md:grid md:grid-cols-6 md:overflow-visible md:px-0 lg:grid-cols-5"
      >
        {personas.map((p, i) => (
          <li
            key={p.id}
            className={cn(
              'w-[46%] min-w-40 shrink-0 snap-start md:col-span-2 md:w-auto md:min-w-0 lg:col-span-1',
              i === 3 && 'md:col-start-2 lg:col-start-auto',
            )}
          >
            <StudentDesk
              persona={p}
              misconceptionId={seats[p.id]}
              knowledge={knowledge[p.id]}
              line={bubbles[p.id]}
              typing={typing === p.id}
              speaking={speaking === p.id}
              className="h-full"
            />
          </li>
        ))}
      </ul>
    </section>
  )
}
