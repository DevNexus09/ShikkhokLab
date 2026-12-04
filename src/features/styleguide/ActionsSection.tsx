import {
  ArrowRight,
  Camera,
  Download,
  Heart,
  Plus,
  Share2,
  Trash2,
  TriangleAlert,
} from 'lucide-react'
import { Avatar } from '@/components/ui/Avatar'
import { StudentAvatar, type AvatarState } from '@/features/practise/avatars/StudentAvatar'
import type { PersonaId } from '@/types'
import { Badge } from '@/components/ui/Badge'
import { Button, type ButtonVariant } from '@/components/ui/Button'
import { IconButton } from '@/components/ui/IconButton'
import { useLanguage } from '@/context/useLanguage'
import { Demo, Section } from './Section'

const variants: ButtonVariant[] = ['primary', 'secondary', 'accent', 'outline', 'ghost', 'danger']
const students = ['Rina Akter', 'Tomal Hossain', 'Nusrat Jahan', 'Arif Rahman', 'রাফি ইসলাম']

export function ActionsSection() {
  const { t } = useLanguage()
  return (
    <Section id="actions" title="Buttons, badges, avatars">
      <Demo label="Button variants">
        {variants.map((v) => (
          <Button key={v} variant={v} className="capitalize">
            {v}
          </Button>
        ))}
      </Demo>
      <Demo label="Sizes">
        <Button size="sm">Small</Button>
        <Button size="md">Medium</Button>
        <Button size="lg">Large</Button>
      </Demo>
      <Demo label="Icons, loading, disabled (labels follow the language toggle)">
        <Button iconLeft={<Camera />}>{t('action.takePhoto')}</Button>
        <Button variant="accent" iconRight={<ArrowRight />}>
          {t('action.startPractice')}
        </Button>
        <Button variant="outline" iconLeft={<Download />}>
          {t('action.download')}
        </Button>
        <Button loading>Reading sheets…</Button>
        <Button variant="secondary" disabled>
          Disabled
        </Button>
      </Demo>
      <Demo label="Icon buttons">
        <IconButton aria-label="Add student" icon={<Plus />} variant="primary" />
        <IconButton aria-label="Share" icon={<Share2 />} variant="outline" />
        <IconButton aria-label="Favourite" icon={<Heart />} />
        <IconButton aria-label="Mark as urgent" icon={<TriangleAlert />} variant="accent" />
        <IconButton aria-label="Delete" icon={<Trash2 />} variant="danger" />
        <IconButton aria-label="Small share" icon={<Share2 />} variant="outline" size="sm" />
      </Demo>
      <Demo label="Badges">
        <Badge>Neutral</Badge>
        <Badge tone="success" dot>
          Fixed
        </Badge>
        <Badge tone="warning">Needs re-check</Badge>
        <Badge tone="danger" icon={<TriangleAlert />}>
          14 students
        </Badge>
        <Badge tone="info">Fractions</Badge>
        <Badge tone="accent">New</Badge>
      </Demo>
      <Demo label="Avatars (initials fallback, deterministic colour)">
        <Avatar name="Rina Akter" size="xs" />
        <Avatar name="Rina Akter" size="sm" />
        <Avatar name="Rina Akter" size="md" />
        <Avatar name="Rina Akter" size="lg" />
        <div className="flex -space-x-2">
          {students.map((name) => (
            <Avatar key={name} name={name} size="md" className="ring-2 ring-white" />
          ))}
        </div>
      </Demo>
      <Demo label="Classroom students (idle, speaking, raised hand, confused, got it)">
        {AVATAR_ROWS.map(([persona, state]) => (
          <figure key={persona} className="flex flex-col items-center gap-1">
            <StudentAvatar persona={persona} state={state} className="size-20" />
            <figcaption className="text-xs text-muted-600">{state}</figcaption>
          </figure>
        ))}
      </Demo>
    </Section>
  )
}

const AVATAR_ROWS: [PersonaId, AvatarState][] = [
  ['rafi', 'speaking'],
  ['mitu', 'confused'],
  ['sabbir', 'raised-hand'],
  ['nusrat', 'got-it'],
  ['tanvir', 'idle'],
]
