import { Keyboard, Mic } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/Button'
import { allowMicrophone } from '@/lib/microphone'

type MicrophoneGateProps = { onVoice: () => void; onType: () => void }

/** Says what the microphone is for before the browser asks, and offers typing instead. */
export function MicrophoneGate({ onVoice, onType }: MicrophoneGateProps) {
  const [asking, setAsking] = useState(false)
  const [refused, setRefused] = useState(false)

  async function ask() {
    setAsking(true)
    try {
      await allowMicrophone()
      onVoice()
    } catch {
      setRefused(true)
      setAsking(false)
    }
  }

  return (
    <main
      id="main"
      className="on-dark flex min-h-dvh flex-col items-center justify-center gap-5 bg-chalk px-6 py-10 text-center text-chalk-text"
    >
      <span className="flex size-16 items-center justify-center rounded-full bg-accent-400 text-ink">
        <Mic aria-hidden="true" className="size-8" />
      </span>
      <h1 className="font-display text-2xl font-semibold">Speak to your class in Bangla</h1>
      <div className="max-w-md space-y-3 text-chalk-text/90">
        <p>
          Tap the microphone, say your line, and tap again to send it. The students answer aloud, so
          headphones help.
        </p>
        <p>
          Your browser shows the microphone as on for the whole lesson, but it is muted except
          between those two taps. Google turns your voice into text; we do not keep the sound. The
          text is saved for your feedback.
        </p>
      </div>
      {refused && (
        <p role="alert" className="max-w-md rounded-lg bg-danger-50 px-4 py-3 text-danger-700">
          We cannot use the microphone. Allow it in your browser’s settings for this page and try
          again, or teach by typing.
        </p>
      )}
      <div className="flex w-full max-w-md flex-col justify-center gap-3 sm:flex-row">
        <Button size="lg" iconLeft={<Mic />} loading={asking} onClick={() => void ask()}>
          {refused ? 'Try again' : 'Use the microphone'}
        </Button>
        <Button size="lg" variant="outline" iconLeft={<Keyboard />} onClick={onType}>
          Type instead
        </Button>
      </div>
    </main>
  )
}
