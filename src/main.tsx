import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { RouterProvider } from 'react-router-dom'
import { LanguageProvider } from '@/context/LanguageContext'
import { RoleProvider } from '@/context/RoleContext'
import { ToastProvider } from '@/context/ToastContext'
import { router } from '@/router'
import '@/index.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <LanguageProvider>
      <RoleProvider>
        <ToastProvider>
          <RouterProvider router={router} />
        </ToastProvider>
      </RoleProvider>
    </LanguageProvider>
  </StrictMode>,
)
