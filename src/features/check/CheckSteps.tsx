import { Camera, Printer, ScanSearch } from 'lucide-react'

const STEPS = [
  {
    icon: Printer,
    title: 'Print the sheet',
    text: '10 questions on one page. Students finish it in about 20 minutes.',
  },
  {
    icon: Camera,
    title: 'Photograph the answers',
    text: 'Snap each sheet with your phone, or upload photos you already have.',
  },
  {
    icon: ScanSearch,
    title: 'See who holds what',
    text: 'Each misconception in your class, and exactly which students hold it.',
  },
]

/** The three steps of a check, so a first-time teacher knows what they are starting. */
export function CheckSteps() {
  return (
    <section aria-labelledby="how-check-works">
      <h2 id="how-check-works" className="sr-only">
        How a check works
      </h2>
      <ol className="grid gap-3 lg:grid-cols-3">
        {STEPS.map(({ icon: Icon, title, text }, i) => (
          <li
            key={title}
            className="flex gap-3 rounded-xl border border-line bg-white p-4 shadow-soft"
          >
            <span
              aria-hidden="true"
              className="relative flex size-10 shrink-0 items-center justify-center rounded-full bg-primary-50 text-primary-700"
            >
              <Icon className="size-5" />
              <span className="absolute -top-1 -right-1 flex size-5 items-center justify-center rounded-full bg-accent-500 text-xs font-bold text-ink">
                {i + 1}
              </span>
            </span>
            <div className="min-w-0">
              <p className="font-semibold text-ink">
                <span className="sr-only">Step {i + 1}: </span>
                {title}
              </p>
              <p className="mt-0.5 text-sm text-muted-600">{text}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  )
}
