// Secrets at rest: encrypted with the operating system's keychain (Electron safeStorage), stored as base64.
import { safeStorage } from 'electron'

/** true when secrets are really encrypted: on Linux without a keyring (GNOME Keyring, KWallet), Electron falls back to
 * "basic_text", a fixed key anyone can read, so nothing is saved then */
export const keychainAvailable = (): boolean =>
  safeStorage.isEncryptionAvailable() &&
  !(process.platform === 'linux' && safeStorage.getSelectedStorageBackend?.() === 'basic_text')

export function encryptSecret(value: string, unavailableMessage: string): string {
  if (!keychainAvailable()) throw new Error(unavailableMessage)
  return safeStorage.encryptString(value).toString('base64')
}

/** The code of a secret that cannot be read anymore: saved by another app or keychain (such as LinuXterm's), or
 * damaged. The interface asks to type it again. */
export const SECRET_UNREADABLE = 'secret.unreadable'

export function decryptSecret(value: string | undefined): string | undefined {
  if (!value) return undefined
  try {
    return safeStorage.decryptString(Buffer.from(value, 'base64'))
  } catch {
    throw new Error(SECRET_UNREADABLE)
  }
}

/** Decrypts, or '' when the value cannot be read anymore (another keychain, a damaged file). */
export function decryptOrEmpty(value: string | undefined): string {
  try {
    return decryptSecret(value) ?? ''
  } catch {
    return ''
  }
}
