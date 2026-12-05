import { MessageSquare, Pencil } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/Button'
import { Textarea } from '@/components/ui/Textarea'

type CommentBoxProps = {
  initial: string
  onSave: (text: string) => void
  onRemove: () => void
  onCancel: () => void
}

/** Inline editor that opens under a transcript turn. */
export function CommentBox({ initial, onSave, onRemove, onCancel }: CommentBoxProps) {
  const [text, setText] = useState(initial)
  return (
    <div className="mt-2 rounded-xl border border-accent-300 bg-accent-50 p-3">
      <Textarea
        label="Your comment for the teacher"
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={3}
        autoFocus
        placeholder="What should they keep, or try instead, at this moment?"
      />
      <div className="mt-2 flex flex-wrap justify-end gap-2">
        {initial && (
          <Button variant="ghost" onClick={onRemove} className="mr-auto">
            Remove
          </Button>
        )}
        <Button variant="secondary" onClick={onCancel}>
          Cancel
        </Button>
        <Button onClick={() => onSave(text.trim())} disabled={!text.trim()}>
          Pin comment
        </Button>
      </div>
    </div>
  )
}

export function PinnedComment({ text, onEdit }: { text: string; onEdit: () => void }) {
  return (
    <div className="mt-2 flex items-start gap-2 rounded-xl border border-accent-300 bg-accent-50 p-3 text-sm">
      <MessageSquare aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-accent-700" />
      <p className="min-w-0 flex-1">{text}</p>
      <button
        type="button"
        onClick={onEdit}
        aria-label="Edit comment"
        className="-m-2 flex size-11 shrink-0 items-center justify-center rounded-lg text-muted-600 hover:text-ink sm:size-8"
      >
        <Pencil aria-hidden="true" className="size-4" />
      </button>
    </div>
  )
}
