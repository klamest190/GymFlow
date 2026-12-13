import { useSyncExternalStore } from 'react'

const subscribe = (onChange: () => void) => {
  window.addEventListener('online', onChange)
  window.addEventListener('offline', onChange)
  return () => {
    window.removeEventListener('online', onChange)
    window.removeEventListener('offline', onChange)
  }
}

/**
 * Whether the device has a connection, from the browser's online/offline events. They work in the
 * iOS WKWebView as well, so no native plugin is needed (SentiaFlow does the same). "Online" can
 * still mean a captive portal; Firestore's own retry covers that, this only drives what we say.
 */
export const useOnline = () =>
  useSyncExternalStore(
    subscribe,
    () => navigator.onLine,
    () => true,
  )
