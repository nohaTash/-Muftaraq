import { ar } from '@/locales/ar'
import { en } from '@/locales/en'
import { detectDeviceLocale, directionOf } from '@/locales'

describe('locales', () => {
  it('Arabic and English have exactly the same keys', () => {
    expect(Object.keys(en).sort()).toEqual(Object.keys(ar).sort())
  })

  it('no translation is empty', () => {
    for (const dict of [ar, en]) {
      for (const [key, value] of Object.entries(dict)) {
        expect(value.trim(), key).not.toBe('')
      }
    }
  })

  it('uses the spec terminology for core product terms', () => {
    expect(ar['feature.F02']).toBe('الاستماع الحر')
    expect(ar['feature.F03']).toBe('الاستماع التفاعلي')
    expect(ar['feature.F05']).toBe('الاستكشاف المؤجل')
    expect(ar['nav.app.knowledge']).toBe('معرفتي')
  })

  it('device language: English if supported, otherwise Arabic (spec ch.11)', () => {
    expect(detectDeviceLocale('en-US')).toBe('en')
    expect(detectDeviceLocale('ar-SA')).toBe('ar')
    expect(detectDeviceLocale('fr-FR')).toBe('ar')
    expect(directionOf('ar')).toBe('rtl')
    expect(directionOf('en')).toBe('ltr')
  })
})
