import { Mic, SendHorizontal } from 'lucide-react'
import { useLayoutEffect, useRef, useState } from 'react'
import { IconButton } from '@/components/ui/IconButton'
import { Textarea } from '@/components/ui/Textarea'
import { useLanguage } from '@/context/useLanguage'
import { Waveform } from '@/features/practise/classroom/ControlBar'
import { cn } from '@/lib/cn'

type SathiInputProps = { onSend: (text: string) => void; disabled: boolean }

/** Grows to about 4 lines. Enter sends, Shift+Enter adds a line. The mic is visual only. */
export function SathiInput({ onSend, disabled }: SathiInputProps) {
  const { t } = useLanguage()
  const [text, setText] = useState('')
  const [listening, setListening] = useState(false)
  const ref = useRef<HTMLTextAreaElement>(null)

  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${el.scrollHeight}px`
  }, [text])

  function send() {
    const q = text.trim()
    if (!q || disabled) return
    onSend(q)
    setText('')
    setListening(false)
  }

  return (
    <form
      className="w-full"
      onSubmit={(e) => {
        e.preventDefault()
        send()
      }}
    >
      {listening && (
        <p role="status" className="mb-2 flex items-center gap-2 text-sm text-danger-700">
          <Waveform className="h-4" />
          {t('sathi.listening')}
        </p>
      )}
      <div className="flex items-end gap-2">
        <IconButton
          variant="outline"
          aria-label={t(listening ? 'sathi.micStop' : 'sathi.mic')}
          aria-pressed={listening}
          icon={listening ? <Waveform className="h-5" /> : <Mic />}
          onClick={() => setListening((v) => !v)}
          className={cn(listening && 'border-danger-300 bg-danger-50 text-danger-700')}
        />
        <div className="min-w-0 flex-1">
          <Textarea
            ref={ref}
            label={t('sathi.inputLabel')}
            hideLabel
            rows={1}
            value={text}
            placeholder={t('sathi.placeholder')}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault()
                send()
              }
            }}
            className="max-h-32 min-h-11 resize-none overflow-y-auto py-2"
          />
        </div>
        <IconButton
          type="submit"
          variant="primary"
          aria-label={t('sathi.send')}
          icon={<SendHorizontal />}
          disabled={disabled || !text.trim()}
        />
      </div>
    </form>
  )
}
