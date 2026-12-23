import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { RouterProvider, createBrowserRouter } from 'react-router-dom'
import { ThemeProvider } from '@mui/material/styles'
import CssBaseline from '@mui/material/CssBaseline'
import { QueryClientProvider } from '@tanstack/react-query'
import './lib/dayjs'
import { queryClient } from './lib/query-client'
import theme from './theme'
import './index.css'
import App from './App.tsx'
import { RouteError } from './components/common'
import { reloadForNewBuild } from './lib/chunk-reload'

// A deploy replaces the hashed chunks: a preload that fails reloads onto the new
// build. A lazy page whose own chunk is gone is caught by `RouteError` below.
window.addEventListener('vite:preloadError', () => {
  reloadForNewBuild()
})

/**
 * First paint waits for the fonts, so text never reflows from a fallback face
 * into Inter and icons never flash as their ligature names. Capped: a slow or
 * blocked font CDN must not hold the app back — after 2.5s it renders anyway
 * (Inter is `display=swap`, so it still arrives). The boot splash in
 * index.html covers the wait.
 */
const FONT_WAIT_MS = 2500;
const fontsReady = Promise.race([
  Promise.all([
    document.fonts.load('400 1em Inter'),
    document.fonts.load('600 1em Inter'),
    document.fonts.load('24px "Material Symbols Outlined"'),
  ]),
  new Promise((resolve) => setTimeout(resolve, FONT_WAIT_MS)),
]).catch(() => undefined);

// A data router, so a screen can hold the user on unsaved work (`useBlocker`, the visit note — KAN-1915).
// One catch-all route renders the app's own <Routes>, exactly as <BrowserRouter> did.
// `errorElement`: a failed lazy page (an expired chunk) reloads instead of the router's default error screen.
const router = createBrowserRouter([{ path: '*', element: <App />, errorElement: <RouteError /> }], {
  // '/' everywhere except GitHub Pages, which serves the app under /frontend/.
  basename: import.meta.env.BASE_URL,
})

void fontsReady.then(() => createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <ThemeProvider theme={theme}>
        <CssBaseline />
        <RouterProvider router={router} />
      </ThemeProvider>
    </QueryClientProvider>
  </StrictMode>,
))
