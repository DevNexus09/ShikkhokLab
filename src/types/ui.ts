export type Lang = 'en' | 'bn'

export type ToastTone = 'success' | 'error' | 'info'

export interface ToastInput {
  title: string
  description?: string
  tone?: ToastTone
}

export interface Crumb {
  label: string
  to?: string
}

export interface AppNotification {
  id: string
  title: string
  time: string
  unread: boolean
}
