import { useEffect, useState } from 'react'
import { Navigate, useParams } from 'react-router-dom'
import { Skeleton } from '@/components/ui/Skeleton'
import { Classroom } from '@/features/practise/classroom/Classroom'
import { MicrophoneGate } from '@/features/practise/classroom/MicrophoneGate'
import { releaseMicrophone } from '@/lib/microphone'
import { useAsync } from '@/lib/useAsync'
import { getLesson, getPersonas, getSimScript, REAL_LESSONS } from '@/services/api'
import type { Topic } from '@/types'

const TOPIC: Record<Topic, string> = {
  fractions: 'Fractions: which is bigger, 1/2 or 1/3?',
  decimals: 'Decimals',
  ratio: 'Ratio',
}

export function ClassroomPage() {
  const { id = '' } = useParams()
  const [speaks, setSpeaks] = useState<boolean>()
  useEffect(() => releaseMicrophone, [])
  const { data, error, reload } = useAsync(
    () => Promise.all([getPersonas(), getSimScript(), getLesson(id)]),
    `classroom:${id}`,
  )

  if (error)
    return (
      <div
        role="alert"
        className="flex h-dvh flex-col items-center justify-center gap-3 p-6 text-center"
      >
        <p>Could not open the classroom: {error.message}</p>
        <button
          type="button"
          onClick={reload}
          className="min-h-11 font-semibold text-primary-700 underline"
        >
          Try again
        </button>
      </div>
    )

  if (!data)
    return (
      <div aria-busy="true" className="flex h-dvh flex-col gap-4 bg-chalk p-4">
        <span className="sr-only">Opening the classroom…</span>
        <Skeleton className="h-10 w-1/2 opacity-30" />
        <Skeleton className="h-40 w-full opacity-30" />
        <Skeleton className="h-48 w-full opacity-30" />
      </div>
    )

  const [personas, script, lesson] = data
  if (lesson.coachStatus !== 'live')
    return <Navigate to={`/app/practise/feedback/${lesson.id}`} replace />
  if (REAL_LESSONS && lesson.mode === 'voice' && speaks === undefined)
    return <MicrophoneGate onVoice={() => setSpeaks(true)} onType={() => setSpeaks(false)} />
  return (
    <Classroom
      personas={personas}
      script={script}
      topic={TOPIC[lesson.topic]}
      lesson={lesson}
      microphone={speaks ?? (!REAL_LESSONS || lesson.mode === 'voice')}
    />
  )
}
