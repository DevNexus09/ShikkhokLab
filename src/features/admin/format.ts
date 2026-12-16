export const usd = (n: number) => `$${n.toFixed(2)}`

export const day = (iso?: string) =>
  iso ? new Date(iso).toLocaleDateString('en-GB', { dateStyle: 'medium' }) : '–'

export const time = (iso?: string) =>
  iso
    ? new Date(iso).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })
    : 'Unknown'

/** process_sheets -> Process sheets */
export const taskName = (task: string) =>
  (task.charAt(0).toUpperCase() + task.slice(1)).replaceAll('_', ' ')
