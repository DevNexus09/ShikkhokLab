import { LanguageToggle } from '@/components/ui/LanguageToggle'
import { useLanguage } from '@/context/useLanguage'
import type { TKey } from '@/lib/i18n'
import { Demo, Section } from './Section'

const sample: TKey[] = [
  'nav.find',
  'nav.practise',
  'nav.prove',
  'nav.bank',
  'page.practise',
  'action.startPractice',
  'action.uploadPhotos',
]

export function LanguageSection() {
  const { t, lang } = useLanguage()
  return (
    <Section
      id="language"
      title="Language"
      description="UI chrome follows the toggle and is saved on this device. Student dialogue is always Bangla."
    >
      <Demo label="Toggle">
        <LanguageToggle />
        <span className="text-sm text-muted-600">
          Current: <strong>{lang}</strong>
        </span>
      </Demo>
      <Demo label="t(key)" className="block">
        <dl className="grid gap-x-6 gap-y-2 sm:grid-cols-[auto_1fr]">
          {sample.map((key) => (
            <div key={key} className="contents">
              <dt className="font-mono text-xs text-muted-600 sm:self-center">{key}</dt>
              <dd className="mb-2 font-medium sm:mb-0">{t(key)}</dd>
            </div>
          ))}
        </dl>
      </Demo>
      <Demo label="Student dialogue (always Bangla)" className="block">
        <div className="on-dark max-w-lg space-y-3 rounded-xl bg-chalk p-4">
          <p
            lang="bn"
            className="w-fit max-w-[85%] rounded-2xl rounded-bl-sm bg-chalk-light px-4 py-2 text-chalk-text"
          >
            <span className="block text-xs font-semibold text-accent-300">রিনা</span>
            আপা, ১/৩ তো বড়, কারণ ৩ তো ২-এর চেয়ে বড় সংখ্যা!
          </p>
          <p
            lang="bn"
            className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-sm bg-accent-500 px-4 py-2 text-ink"
          >
            একটা রুটি ৩ ভাগ করলে প্রতিটা টুকরো বড় হয়, না ছোট?
          </p>
        </div>
      </Demo>
    </Section>
  )
}
