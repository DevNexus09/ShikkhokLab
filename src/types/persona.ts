import type { Bilingual } from './bank'

export type PersonaId = 'rafi' | 'mitu' | 'sabbir' | 'nusrat' | 'tanvir'

export interface BilingualLine extends Bilingual {
  /** When the persona tends to say it. */
  context: string
}

export interface Persona {
  id: PersonaId
  name: Bilingual
  archetype: string
  /** Hex colour used for their avatar ring and chat bubble accent. */
  color: string
  avatarDescription: string
  voiceNote: string
  traits: string[]
  /** When they speak up in the simulated class. */
  speaksWhen: string
  defaultMisconceptions: string[]
  sampleLines: BilingualLine[]
}
