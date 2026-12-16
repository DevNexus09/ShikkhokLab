import { describe, expect, it } from 'vitest'
import { emailError, newPasswordError, phoneError } from './validate'

describe('phoneError', () => {
  it.each(['01712345678', '+8801712-345 678', '8801712345678', '০১৭১২৩৪৫৬৭৮'])(
    'accepts %s',
    (phone) => expect(phoneError(phone)).toBeUndefined(),
  )
  it.each(['', '0171234567', '01212345678', '+15551234567', 'abc'])('refuses "%s"', (phone) =>
    expect(phoneError(phone)).toBeDefined(),
  )
})

it('checks emails and new passwords', () => {
  expect(emailError('a@b.bd')).toBeUndefined()
  expect(emailError('a@b')).toBeDefined()
  expect(newPasswordError('1234567')).toBeDefined()
  expect(newPasswordError('12345678')).toBeUndefined()
})
