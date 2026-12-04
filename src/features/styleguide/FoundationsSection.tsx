import { Fraction } from '@/components/ui/Fraction'
import { Demo, Section } from './Section'

const swatches: [name: string, className: string, hex: string][] = [
  ['primary-50', 'bg-primary-50', '#EAF4EE'],
  ['primary-100', 'bg-primary-100', '#CFE6D8'],
  ['primary-300', 'bg-primary-300', '#6FB38C'],
  ['primary-600', 'bg-primary-600', '#146C43'],
  ['primary-700', 'bg-primary-700', '#0F5132'],
  ['primary-900', 'bg-primary-900', '#072A1A'],
  ['accent-100', 'bg-accent-100', '#FDECC0'],
  ['accent-300', 'bg-accent-300', '#F8C94D'],
  ['accent-500', 'bg-accent-500', '#F2A900'],
  ['accent-700', 'bg-accent-700', '#9E6A00'],
  ['danger-50', 'bg-danger-50', '#FCEDEB'],
  ['danger-500', 'bg-danger-500', '#C0392B'],
  ['success-600', 'bg-success-600', '#237A48'],
  ['warning-500', 'bg-warning-500', '#E09B00'],
  ['info-600', 'bg-info-600', '#2563A8'],
  ['surface', 'bg-surface', '#FBF8F2'],
  ['white', 'bg-white', '#FFFFFF'],
  ['muted-100', 'bg-muted-100', '#EFECE5'],
  ['muted-300', 'bg-muted-300', '#CBC5BA'],
  ['muted-600', 'bg-muted-600', '#625D55'],
  ['ink', 'bg-ink', '#1C1C1A'],
  ['chalk', 'bg-chalk', '#1F3B2F'],
]

export function FoundationsSection() {
  return (
    <Section
      id="foundations"
      title="Foundations"
      description="Colour tokens, type and maths notation."
    >
      <Demo label="Colour" className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
        {swatches.map(([name, className, hex]) => (
          <div key={name} className="min-w-0">
            <div className={`h-14 rounded-lg ring-1 ring-ink/10 ring-inset ${className}`} />
            <p className="mt-1.5 truncate text-sm font-semibold">{name}</p>
            <p className="text-xs text-muted-600 uppercase">{hex}</p>
          </div>
        ))}
      </Demo>

      <Demo label="Type" className="block space-y-3">
        <p className="font-display text-4xl font-extrabold tracking-tight sm:text-5xl">
          Find, Practise, Prove
        </p>
        <p className="font-display text-2xl font-bold">Display · Bricolage Grotesque</p>
        <p className="max-w-prose text-lg">
          Body · Hind Siliguri. 14 of 40 students think one third is bigger than one half.
        </p>
        <p lang="bn" className="max-w-prose text-lg">
          বাংলা · হিন্দ শিলিগুড়ি। ৪০ জনের মধ্যে ১৪ জন মনে করে এক-তৃতীয়াংশ এক-অর্ধেকের চেয়ে বড়।
        </p>
        <p className="text-sm text-muted-600">Small · secondary text on paper meets WCAG AA.</p>
      </Demo>

      <Demo label="Fractions">
        <span className="flex items-center gap-3 font-display text-4xl text-ink">
          <Fraction numerator={1} denominator={3} />
          <span className="text-danger-600">&gt;</span>
          <Fraction numerator={1} denominator={2} />
          <span className="font-body text-base text-danger-700">✗ misconception</span>
        </span>
        <p className="w-full text-lg">
          Inline: 14 of 40 think <Fraction variant="inline" numerator={1} denominator={3} /> &gt;{' '}
          <Fraction variant="inline" numerator={1} denominator={2} />, and 9 add tops and bottoms:{' '}
          <Fraction variant="inline" numerator={1} denominator={2} /> +{' '}
          <Fraction variant="inline" numerator={1} denominator={3} /> ={' '}
          <Fraction variant="inline" numerator={2} denominator={5} />.
        </p>
      </Demo>

      <Demo label="Chalkboard (classroom simulator only)">
        <div className="on-dark w-full rounded-xl bg-chalk p-5 text-chalk-text sm:p-8">
          <p className="font-display text-sm tracking-widest text-accent-300 uppercase">
            Today · Comparing fractions
          </p>
          <p className="mt-3 flex flex-wrap items-center gap-4 font-display text-3xl sm:text-4xl">
            <Fraction numerator={1} denominator={2} /> <span>vs</span>{' '}
            <Fraction numerator={1} denominator={3} />
          </p>
          <p lang="bn" className="mt-3 text-chalk-text/85">
            কোনটা বড়? ছবি এঁকে দেখাও।
          </p>
        </div>
      </Demo>
    </Section>
  )
}
