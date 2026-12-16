import type { ReactNode } from 'react'
import { Card, CardHeader } from './Card'
import { Skeleton } from './Skeleton'

type ChartCardProps = {
  title: string
  description?: string
  /** One-sentence summary read by screen readers in place of the drawing. */
  summary: string
  table?: { columns: string[]; rows: (string | number)[][] }
  loading?: boolean
  height?: string
  footer?: ReactNode
  className?: string
  children: ReactNode
}

/**
 * A chart in a card: the drawing is hidden from screen readers; a summary and a table view carry it.
 * Give the Recharts chart `accessibilityLayer={false}`, or keyboard focus lands inside the hidden part.
 */
export function ChartCard({
  title,
  description,
  summary,
  table,
  loading,
  height = 'h-64',
  footer,
  className,
  children,
}: ChartCardProps) {
  return (
    <Card className={className}>
      <CardHeader title={title} description={description} />
      <figure className="space-y-3 p-4 sm:p-5">
        {loading ? (
          <Skeleton className={`${height} w-full`} />
        ) : (
          <div className={height} aria-hidden="true">
            {children}
          </div>
        )}
        {footer}
        <figcaption className="sr-only">{summary}</figcaption>
        {table && !loading && (
          <details className="text-sm">
            <summary className="inline-flex min-h-11 cursor-pointer items-center rounded-md font-semibold text-primary-700 sm:min-h-8">
              View as table
            </summary>
            <div className="mt-2 overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="border-b border-line">
                    {table.columns.map((c) => (
                      <th key={c} scope="col" className="px-2 py-1.5 font-semibold text-muted-700">
                        {c}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {table.rows.map((r) => (
                    <tr key={String(r[0])} className="border-b border-line last:border-0">
                      {r.map((cell, i) => (
                        <td key={i} className="px-2 py-1.5 tabular-nums">
                          {cell}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        )}
      </figure>
    </Card>
  )
}
