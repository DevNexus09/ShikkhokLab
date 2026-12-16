import { FileText } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ButtonLink } from '@/components/ui/ButtonLink'
import { useLanguage } from '@/context/useLanguage'
import type { SathiCitation, SathiMessage, SathiTable } from '@/types'
import { ConfirmCard } from './ConfirmCard'
import { SathiAvatar } from './SathiEmpty'

type BubbleProps = {
  message: SathiMessage
  /** Reveal the text bit by bit, unless it was shown while it was being written. */
  typeIn: boolean
  onGrow: () => void
  onNavigate: () => void
}

export function SathiBubble(props: BubbleProps) {
  const { t } = useLanguage()
  const { message } = props
  if (message.role === 'user')
    return (
      <div className="flex justify-end">
        <p className="max-w-[85%] rounded-2xl rounded-tr-sm bg-primary-600 px-4 py-2.5 break-words whitespace-pre-wrap text-white">
          <span className="sr-only">{t('sathi.you')}: </span>
          {message.text}
        </p>
      </div>
    )
  return <SathiReply {...props} />
}

/** An answer that is still being written. */
export function SathiWriting({ text }: { text: string }) {
  return (
    <div className="flex gap-3">
      <SathiAvatar />
      <p
        aria-hidden="true"
        className="min-w-0 flex-1 rounded-2xl rounded-tl-sm bg-muted-50 px-4 py-3 leading-relaxed whitespace-pre-line"
      >
        {text}
      </p>
    </div>
  )
}

/** Reveals the text a few characters at a time ("types in"); instant with reduced motion. */
function useTypewriter(text: string, typeIn: boolean, onTick: () => void): string {
  const [n, setN] = useState(() =>
    typeIn && !window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : text.length,
  )
  useEffect(() => {
    if (n >= text.length) return
    const id = window.setTimeout(() => {
      setN((x) => Math.min(text.length, x + 3))
      onTick()
    }, 14)
    return () => window.clearTimeout(id)
  }, [n, text.length, onTick])
  return text.slice(0, n)
}

function SathiReply({ message, typeIn, onGrow, onNavigate }: BubbleProps) {
  const shown = useTypewriter(message.text, typeIn, onGrow)
  const done = shown.length === message.text.length
  const { students, table, confirm, citations, actions } = message

  return (
    <div className="flex gap-3">
      <SathiAvatar />
      <div className="min-w-0 flex-1 space-y-3 rounded-2xl rounded-tl-sm bg-muted-50 px-4 py-3">
        <p aria-hidden={!done} className="leading-relaxed whitespace-pre-line">
          {shown}
        </p>
        {done && (
          <div className="animate-fade-in space-y-3">
            {students && (
              <ul className="flex flex-wrap gap-1.5">
                {students.map((s) => (
                  <li
                    key={s}
                    className="rounded-full border border-line bg-white px-2.5 py-1 text-sm font-medium"
                  >
                    {s}
                  </li>
                ))}
              </ul>
            )}
            {table && <MiniTable table={table} />}
            {confirm && <ConfirmCard confirm={confirm} onGrow={onGrow} onNavigate={onNavigate} />}
            {citations && citations.length > 0 && (
              <ul className="flex flex-wrap gap-1.5">
                {citations.map((c) => (
                  <li key={c.to ?? c.label}>
                    <Citation citation={c} onNavigate={onNavigate} />
                  </li>
                ))}
              </ul>
            )}
            {actions?.map((a) => (
              <ButtonLink
                key={a.label}
                to={a.to}
                state={a.state}
                onClick={onNavigate}
                variant="outline"
                size="sm"
              >
                {a.label}
              </ButtonLink>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

function MiniTable({ table }: { table: SathiTable }) {
  return (
    <table className="w-full rounded-lg bg-white text-sm">
      <thead>
        <tr>
          {table.columns.map((c, i) => (
            <th
              key={c}
              scope="col"
              className={`px-3 py-2 font-semibold text-muted-700 ${i ? 'text-right' : 'text-left'}`}
            >
              {c}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {table.rows.map((row) => (
          <tr key={row[0]} className="border-t border-line">
            {row.map((cell, i) => (
              <td key={i} className={`px-3 py-2 ${i ? 'text-right tabular-nums' : ''}`}>
                {cell}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  )
}

function Citation({ citation, onNavigate }: { citation: SathiCitation; onNavigate: () => void }) {
  const { t } = useLanguage()
  const body = (
    <>
      <FileText aria-hidden="true" className="size-3.5 shrink-0" />
      <span>
        <span className="text-muted-600">{t('sathi.source')}</span> {citation.label}
      </span>
    </>
  )
  const cls =
    'inline-flex min-h-11 items-center gap-1.5 rounded-full border border-line bg-white px-3 py-1 text-left text-xs font-medium sm:min-h-8'
  return citation.to ? (
    <Link
      to={citation.to}
      onClick={onNavigate}
      className={`${cls} text-primary-700 hover:border-primary-300 hover:bg-primary-50`}
    >
      {body}
    </Link>
  ) : (
    <span className={cls}>{body}</span>
  )
}
