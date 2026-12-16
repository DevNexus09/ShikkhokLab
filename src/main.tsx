import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { RouterProvider } from 'react-router-dom'
import { LanguageProvider } from '@/context/LanguageContext'
import { RoleProvider } from '@/context/RoleContext'
import { ToastProvider } from '@/context/ToastContext'
import { report, watchForErrors } from '@/lib/reportErrors'
import { router } from '@/router'
import '@/index.css'

watchForErrors()

createRoot(document.getElementById('root')!, { onUncaughtError: report }).render(
  <StrictMode>
    <LanguageProvider>
      <ToastProvider>
        <RoleProvider>
          <RouterProvider router={router} />
        </RoleProvider>
      </ToastProvider>
    </LanguageProvider>
  </StrictMode>,
)
