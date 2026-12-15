import { useCallback } from 'react'
import { useAuth } from '../../auth/authContext'
import { requestSignUp } from './signUpIntent'

/** A guest's way to an account: the sign-up form; what was logged and bought comes along. */
export function useCreateAccount(): () => void {
  const { signOut } = useAuth()
  return useCallback(() => {
    requestSignUp()
    void signOut()
  }, [signOut])
}
