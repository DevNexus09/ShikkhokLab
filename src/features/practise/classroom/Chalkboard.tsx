import { PencilLine, Presentation } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { cn } from '@/lib/cn'
import type { TeacherLine } from '@/types'

const OPENING: TeacherLine = {
  bn: 'আজকের প্রশ্ন: ১/২ আর ১/৩, কোনটা বড়?',
  en: 'Today’s question: which is bigger, 1/2 or 1/3?',
}

function Bar({ parts, label }: { parts: number; label: string }) {
  return (
    <div className="flex items-center gap-3">
      <span className="w-10 shrink-0 text-right font-chalk text-2xl text-chalk-text">{label}</span>
      <div className="flex h-9 flex-1 overflow-hidden rounded border-2 border-chalk-text/80">
        {Array.from({ length: parts }, (_, i) => (
          <span
            key={i}
            className={cn(
              'flex-1 border-chalk-text/70 not-last:border-r-2 not-last:border-dashed',
              i === 0 && 'bg-accent-300/70',
            )}
          />
        ))}
      </div>
    </div>
  )
}

type ChalkboardProps = {
  keyPoint?: TeacherLine
  drawing: boolean
  onToggleDrawing: () => void
  onShowModel: () => void
}

export function Chalkboard({ keyPoint, drawing, onToggleDrawing, onShowModel }: ChalkboardProps) {
  const point = keyPoint ?? OPENING
  return (
    <section
      aria-label="Chalkboard"
      className="rounded-xl border-[6px] border-[#7a5a36] bg-chalk-light p-3 shadow-[inset_0_0_40px_rgb(0_0_0/0.35)] md:p-6"
    >
      <p className="text-xs font-semibold tracking-wider text-chalk-text/75 uppercase">Key point</p>
      <div aria-live="polite" key={point.bn} className="animate-fade-in">
        <p
          lang="bn"
          className="mt-1 line-clamp-2 font-chalk text-xl leading-snug text-chalk-text md:line-clamp-none md:text-3xl"
        >
          {point.bn}
        </p>
        <p className="mt-1 hidden font-chalk text-lg text-chalk-text/75 sm:block">{point.en}</p>
      </div>

      {drawing && (
        <figure className="mt-4 animate-fade-in space-y-2 md:max-w-xl">
          <Bar parts={2} label="1/2" />
          <Bar parts={3} label="1/3" />
          <figcaption className="pl-13 font-chalk text-sm text-chalk-text/75">
            Same roti, shared by 2 and by 3. The shaded piece is one share.
          </figcaption>
        </figure>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button
          type="button"
          aria-pressed={drawing}
          onClick={onToggleDrawing}
          className={cn(
            'inline-flex min-h-11 items-center gap-2 rounded-lg border-2 border-dashed px-3 text-sm font-semibold text-chalk-text transition-colors sm:min-h-9',
            drawing ? 'border-accent-300 bg-white/10' : 'border-chalk-text/50 hover:bg-white/5',
          )}
        >
          <PencilLine aria-hidden="true" className="size-4" />
          Draw a model
        </button>
        {drawing && (
          <Button variant="accent" size="sm" iconLeft={<Presentation />} onClick={onShowModel}>
            Show to class
          </Button>
        )}
      </div>
    </section>
  )
}
