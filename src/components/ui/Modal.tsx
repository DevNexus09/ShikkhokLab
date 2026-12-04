import { DialogShell, type DialogShellProps } from './DialogShell'

/** Full-screen sheet on mobile, centred card from 640px up. */
export function Modal(props: DialogShellProps) {
  return (
    <DialogShell
      {...props}
      className="m-0 h-dvh max-h-none w-full max-w-none animate-sheet-up sm:m-auto sm:h-auto sm:max-h-[85dvh] sm:max-w-lg sm:animate-fade-in sm:rounded-xl"
    />
  )
}
