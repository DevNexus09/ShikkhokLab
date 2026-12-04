import { DialogShell, type DialogShellProps } from './DialogShell'

/** Bottom sheet on mobile, right-hand panel from 640px up. */
export function Drawer(props: DialogShellProps) {
  return (
    <DialogShell
      {...props}
      className="mx-0 mt-auto mb-0 max-h-[85dvh] w-full max-w-none animate-sheet-up rounded-t-2xl sm:my-0 sm:mr-0 sm:ml-auto sm:h-dvh sm:max-h-none sm:w-[26rem] sm:animate-slide-in-right sm:rounded-none sm:rounded-l-2xl"
    />
  )
}
