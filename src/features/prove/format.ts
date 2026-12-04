export const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })

export const percentDrop = (before: number, after: number) =>
  before ? Math.round(((before - after) / before) * 100) : 0
