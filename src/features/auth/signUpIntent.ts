/**
 * "Create account" in the guest mode signs the guest out; this flag makes the login screen that
 * follows open on the sign-up form. sessionStorage, so it never outlives the tab.
 */
const KEY = 'gymflow:open-sign-up'

export function requestSignUp(): void {
  try {
    sessionStorage.setItem(KEY, '1')
  } catch {
    // Without storage the login screen simply opens on the sign-in form.
  }
}

/** Read once by the login screen; cleared right after (see LoginScreen). */
export function signUpRequested(): boolean {
  try {
    return sessionStorage.getItem(KEY) === '1'
  } catch {
    return false
  }
}

export function clearSignUpRequest(): void {
  try {
    sessionStorage.removeItem(KEY)
  } catch {
    // Nothing to clear.
  }
}
