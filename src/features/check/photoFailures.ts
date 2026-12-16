import type { PhotoFailure } from '@/types'

/** What went wrong with a photo, and what to do about it. */
export const FAILURES: Record<PhotoFailure, { reason: string; fix: string }> = {
  not_an_image: { reason: 'This file is not a photo.', fix: 'Take a photo of the sheet.' },
  no_markers: {
    reason: 'The corner squares could not be found.',
    fix: 'Take it again with all four black corners inside the photo.',
  },
  blurry: { reason: 'The photo is blurry.', fix: 'Take it again, holding the phone still.' },
  no_qr: {
    reason: 'The code that says whose sheet it is could not be read.',
    fix: 'Choose the student below, or take the photo again.',
  },
  old_sheet: {
    reason: 'This sheet was printed with an older design.',
    fix: 'Print the sheets again.',
  },
  other_test: {
    reason: 'This sheet belongs to another test.',
    fix: 'Add it to the test it was printed for.',
  },
  unknown_roll: {
    reason: 'No student in this class has the roll number on this sheet.',
    fix: 'Choose the student below.',
  },
  duplicate_roll: {
    reason: "This student's sheet has already been read.",
    fix: 'Remove this photo, or choose the right student below.',
  },
  unreadable: {
    reason: 'The answers on this photo could not be read.',
    fix: 'Take it again in better light.',
  },
}

/** Failures where the page itself is fine and only the student is unknown. */
export const CAN_ASSIGN: PhotoFailure[] = ['no_qr', 'unknown_roll', 'duplicate_roll']
