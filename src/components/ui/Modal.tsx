import { DialogShell, type DialogShellProps } from './DialogShell'

/** Bottom sheet sized to its content on mobile, centred card from 640px up. */
export function Modal(props: DialogShellProps) {
  return (
    <DialogShell
      {...props}
      className="mx-0 mt-auto mb-0 max-h-[92dvh] w-full max-w-none animate-sheet-up rounded-t-2xl pb-[env(safe-area-inset-bottom)] sm:m-auto sm:max-h-[85dvh] sm:max-w-lg sm:animate-fade-in sm:rounded-xl sm:pb-0"
    />
  )
}
