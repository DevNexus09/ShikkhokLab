import { MathText } from '@/features/check/MathText'
import type { Misconception } from '@/types'

function Answer({ label, text, tone }: { label: string; text: string; tone: string }) {
  return (
    <div className={`rounded-xl border p-3 ${tone}`}>
      <p className="text-xs font-semibold tracking-wide uppercase">{label}</p>
      <p className="mt-1 text-lg font-semibold">
        <MathText text={text} />
      </p>
    </div>
  )
}

export function Detect({ m }: { m: Misconception }) {
  return (
    <div className="space-y-4">
      <p>{m.description}</p>
      <div className="rounded-xl border border-line bg-surface p-4">
        <p className="text-sm font-semibold text-muted-700">Detection rule</p>
        <p className="mt-1">{m.detectionRule}</p>
      </div>
      <div>
        <p className="text-sm font-semibold text-muted-700">Worked example</p>
        <p className="mt-1 text-lg">
          <MathText text={m.exampleItem} />
        </p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <Answer
            label="Correct answer"
            text={m.exampleCorrectAnswer}
            tone="border-success-100 bg-success-50 text-success-700"
          />
          <Answer
            label="Predicted wrong answer"
            text={m.exampleWrongAnswer}
            tone="border-danger-100 bg-danger-50 text-danger-700"
          />
        </div>
      </div>
    </div>
  )
}

export function Behaves({ m }: { m: Misconception }) {
  const { says, insistsWhen, convincedBy } = m.aiBehaviour
  return (
    <div className="space-y-4">
      <figure className="rounded-xl border border-accent-300 bg-accent-50 p-4">
        <blockquote>
          <p lang="bn" className="text-lg font-medium">
            “{says.bn}”
          </p>
          <p className="mt-1 text-sm text-muted-700">“{says.en}”</p>
        </blockquote>
        <figcaption className="mt-2 text-xs text-muted-600">
          A typical line from the AI student
        </figcaption>
      </figure>
      <dl className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-xl border border-line p-4">
          <dt className="text-sm font-semibold text-danger-700">Insists when</dt>
          <dd className="mt-1">{insistsWhen}</dd>
        </div>
        <div className="rounded-xl border border-line p-4">
          <dt className="text-sm font-semibold text-success-700">Convinced by</dt>
          <dd className="mt-1">{convincedBy}</dd>
        </div>
      </dl>
    </div>
  )
}

export function Clears({ m }: { m: Misconception }) {
  return (
    <ul className="grid gap-3 md:grid-cols-2">
      {m.clearingMoves.map((move) => (
        <li
          key={move.title}
          className="flex flex-col gap-2 rounded-xl border border-line bg-white p-4"
        >
          <p className="text-xs font-semibold tracking-wide text-primary-700 uppercase">
            {move.kind.replace('-', ' ')}
          </p>
          <h3 className="font-semibold">{move.title}</h3>
          <p className="text-sm text-muted-700">{move.description}</p>
          <p className="mt-auto rounded-lg bg-surface p-2 text-sm italic">{move.example}</p>
        </li>
      ))}
    </ul>
  )
}

export function Nctb({ m }: { m: Misconception }) {
  const rows = [
    ['Class', String(m.nctb.classLevel)],
    ['Chapter', m.nctb.chapter],
    ['Learning outcome', m.nctb.learningOutcome],
  ]
  return (
    <dl className="divide-y divide-line rounded-xl border border-line">
      {rows.map(([k, v]) => (
        <div key={k} className="grid gap-1 p-4 sm:grid-cols-[10rem_1fr]">
          <dt className="text-sm font-semibold text-muted-700">{k}</dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  )
}
