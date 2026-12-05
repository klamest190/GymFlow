/**
 * The legal pages (public/privacy.html, public/terms.html). Always the absolute URL on the web
 * host: in the native app a relative link would navigate the WebView away from the app, while an
 * external URL opens in the system browser.
 */
const SITE = 'https://gym-flow-alpha-six.vercel.app'

export const LEGAL_URLS = {
  privacy: `${SITE}/privacy.html`,
  terms: `${SITE}/terms.html`,
} as const
