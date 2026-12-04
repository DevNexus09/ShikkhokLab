import { useOutletContext } from 'react-router-dom'

export interface ShellContext {
  openSathi: () => void
}

/** Actions AppShell exposes to the page rendered in its <Outlet />. */
export const useShell = () => useOutletContext<ShellContext>()
