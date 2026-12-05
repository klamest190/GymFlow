import { LazyMotion, MotionConfig } from 'framer-motion'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
// Archivo with both axes (width 62–125 %, weight 100–900), served from our own host: no request
// to Google Fonts (privacy) and it works offline and in the native app.
import '@fontsource-variable/archivo/wdth.css'
import './index.css'
import App from './App.tsx'
import { AuthProvider } from './auth/AuthProvider'
import { ToastProvider } from './components/ui/ToastProvider'
import { initNative } from './lib/native'
import { initPwa } from './lib/pwa'

initPwa()
initNative()

// The animation engine is its own chunk: the app renders immediately with the small `m`
// components, and animations switch on once the features have arrived (a few ms later).
const loadMotionFeatures = () => import('./lib/motionFeatures').then((module) => module.default)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {/* `strict`: a full `motion.*` component would silently pull the whole engine back in. */}
    <LazyMotion features={loadMotionFeatures} strict>
      {/* Framer Motion ignores the CSS media query; this honors "reduce motion" for JS animations too. */}
      <MotionConfig reducedMotion="user">
        <ToastProvider>
          <AuthProvider>
            <App />
          </AuthProvider>
        </ToastProvider>
      </MotionConfig>
    </LazyMotion>
  </StrictMode>,
)
