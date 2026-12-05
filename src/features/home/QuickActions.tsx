import { Library, MessageCircleQuestion, Mic, Printer, ScanLine } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Card, CardHeader } from '@/components/ui/Card'
import { useShell } from '@/components/layout/useShell'
import { cn } from '@/lib/cn'

const tile =
  'flex min-h-20 flex-col items-start justify-between gap-2 rounded-lg border border-line bg-white p-3 text-left text-sm font-semibold transition-colors hover:border-primary-300 hover:bg-primary-50'

function Icon({ children }: { children: ReactNode }) {
  return (
    <span aria-hidden="true" className="text-primary-700 [&>svg]:size-5">
      {children}
    </span>
  )
}

type QuickActionsProps = {
  className?: string
  /** New teachers have no class yet: swap the Check and Prove actions for the bank. */
  practiseOnly?: boolean
}

export function QuickActions({ className, practiseOnly }: QuickActionsProps) {
  const { openSathi } = useShell()
  return (
    <Card className={cn('flex flex-col', className)}>
      <CardHeader title="Quick actions" />
      <div
        className={cn(
          'grid flex-1 grid-cols-2 gap-3 p-4 sm:p-5',
          practiseOnly ? 'sm:grid-cols-3' : 'sm:grid-cols-4 lg:grid-cols-2',
        )}
      >
        {!practiseOnly && (
          <Link to="/app/check/new" className={tile}>
            <Icon>
              <ScanLine />
            </Icon>
            New class test (Check)
          </Link>
        )}
        <Link to="/app/practise" className={tile}>
          <Icon>
            <Mic />
          </Icon>
          Start a practice
        </Link>
        {practiseOnly ? (
          <Link to="/app/bank" className={tile}>
            <Icon>
              <Library />
            </Icon>
            Browse the bank
          </Link>
        ) : (
          <Link to="/app/prove" className={tile}>
            <Icon>
              <Printer />
            </Icon>
            Print a recheck
          </Link>
        )}
        <button type="button" onClick={openSathi} className={tile}>
          <Icon>
            <MessageCircleQuestion />
          </Icon>
          Ask Sathi
        </button>
      </div>
    </Card>
  )
}
