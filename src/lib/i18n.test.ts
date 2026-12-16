import { describe, expect, it } from 'vitest'
import { T_KEYS, translate } from './i18n'

describe('translate', () => {
  it('returns the English and Bangla text for a key', () => {
    expect(translate('en', 'nav.check')).toBe('Check')
    expect(translate('bn', 'nav.check')).toBe('যাচাই')
  })

  it('has every text in Bangla', () => {
    const notBangla = T_KEYS.filter((key) => !/[\u0980-\u09FF]/.test(translate('bn', key)))
    expect(notBangla).toEqual([])
  })
})
