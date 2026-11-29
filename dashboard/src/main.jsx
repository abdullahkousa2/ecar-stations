import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { RouterProvider } from 'react-router'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MotionConfig } from 'motion/react'
import { Toaster } from 'sonner'
import { AuthProvider } from './providers/AuthProvider'
import { ThemeProvider, useTheme } from './providers/ThemeProvider'
import { I18nProvider, useI18n } from './i18n'
import { router } from './app/router'
import './index.css'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 15_000,
      retry: (count, error) => count < 2 && !(error?.response?.status < 500),
      refetchOnWindowFocus: false,
    },
  },
})

function ThemedToaster() {
  const { theme } = useTheme()
  const { rtl } = useI18n()
  return <Toaster theme={theme} dir={rtl ? 'rtl' : 'ltr'} position={rtl ? 'bottom-left' : 'bottom-right'} richColors closeButton />
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <I18nProvider>
      <ThemeProvider>
        {/* Respect the OS "reduce motion" setting everywhere */}
        <MotionConfig reducedMotion="user">
          <AuthProvider>
            <RouterProvider router={router} />
          </AuthProvider>
          <ThemedToaster />
        </MotionConfig>
      </ThemeProvider>
      </I18nProvider>
    </QueryClientProvider>
  </StrictMode>,
)
