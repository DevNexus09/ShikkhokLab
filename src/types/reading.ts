/** One student's printed copy. `qr` is rows of 0 and 1 (1 = black); empty in the offline demo. */
export interface PrintedSheet {
  roll: number
  name: string
  qr: string[]
}

/** Why a photo could not be read. */
export type PhotoFailure =
  | 'not_an_image'
  | 'no_markers'
  | 'blurry'
  | 'no_qr'
  | 'old_sheet'
  | 'other_test'
  | 'unknown_roll'
  | 'duplicate_roll'
  | 'unreadable'

export interface Photo {
  id: string
  status: 'waiting' | 'read' | 'failed'
  studentId?: string
  failure?: PhotoFailure
}
