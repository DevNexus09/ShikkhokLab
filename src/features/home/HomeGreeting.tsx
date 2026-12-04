import type { ReactNode } from 'react'
import { Skeleton } from '@/components/ui/Skeleton'

const dateOptions: Intl.DateTimeFormatOptions = {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
}

function greeting(hour: number) {
  if (hour < 12) return 'Good morning'
  if (hour < 17) return 'Good afternoon'
  return 'Good evening'
}

type HomeGreetingProps = { name?: string; line: ReactNode }

export function HomeGreeting({ name, line }: HomeGreetingProps) {
  const now = new Date()
  const first = name?.split(' ')[0]
  return (
    <header className="space-y-2">
      <p className="text-sm text-muted-600">
        <time dateTime={now.toISOString().slice(0, 10)}>
          {now.toLocaleDateString('en-GB', dateOptions)}
        </time>
        <span aria-hidden="true"> · </span>
        <span lang="bn">{now.toLocaleDateString('bn-BD', dateOptions)}</span>
      </p>
      <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
        {greeting(now.getHours())}
        {first ? `, ${first}` : <Skeleton className="ml-2 inline-block h-7 w-28 align-middle" />}
      </h1>
      <div className="text-muted-700">{line}</div>
    </header>
  )
}
