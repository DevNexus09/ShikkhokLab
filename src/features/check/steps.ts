import type { CheckStep } from './checkFormat'

export const STEPS = ['Choose', 'Print sheet', 'Upload photos']
export const STEP_OF: Record<CheckStep, number> = { print: 1, upload: 2, read: 2 }
