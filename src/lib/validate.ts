/** Form checks shared by log in, sign up and settings. The server checks everything again. */

export const MIN_PASSWORD = 8

export function emailError(email: string): string | undefined {
  if (!email.trim()) return 'Enter your email address.'
  if (!/^\S+@\S+\.\S+$/.test(email.trim())) return 'Enter a valid email, like name@school.edu.bd.'
}

/** Accepts 01XXXXXXXXX with an optional +88, spaces, dashes and Bangla digits. */
export function phoneError(phone: string): string | undefined {
  if (!phone.trim()) return 'Enter your mobile number.'
  const latin = phone
    .replace(/[০-৯]/g, (d) => String(d.charCodeAt(0) - 0x09e6))
    .replace(/[\s-]/g, '')
  if (!/^(\+?88)?01[3-9]\d{8}$/.test(latin)) return 'Enter a mobile number, like 01712345678.'
}

export function newPasswordError(password: string): string | undefined {
  if (password.length < MIN_PASSWORD) return `Password must be at least ${MIN_PASSWORD} characters.`
}

/** The message of a failed API call; they are all written to be shown. */
export const messageOf = (e: unknown): string => (e instanceof Error ? e.message : String(e))
