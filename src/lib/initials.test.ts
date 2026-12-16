import { describe, expect, it } from 'vitest'
import { initials } from './initials'

describe('initials', () => {
  it('takes the first letter of the first two words', () => {
    expect(initials('Nasrin Akter Chowdhury')).toBe('NA')
  })

  it('handles one word, extra spaces and Bangla names', () => {
    expect(initials('  rafi ')).toBe('R')
    expect(initials('নাসরিন আক্তার')).toBe('নআ')
  })
})
