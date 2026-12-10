import { describe, expect, test } from 'vitest'
import { DEFAULT_APP_SETTINGS, validateAppSettings } from './appSettings.ts'

describe('DEFAULT_APP_SETTINGS', () => {
  test('初期値は ドレミ表記，自動で次へ進む', () => {
    expect(DEFAULT_APP_SETTINGS).toEqual({ notation: 'solfege', autoAdvance: true })
  })
})

describe('validateAppSettings', () => {
  test('正しい設定はそのまま使う', () => {
    const settings = { notation: 'letter', autoAdvance: false }
    expect(validateAppSettings(settings)).toEqual(settings)
  })

  test('初期値と同じ内容の設定もそのまま使う', () => {
    expect(validateAppSettings({ notation: 'solfege', autoAdvance: true })).toEqual({
      notation: 'solfege',
      autoAdvance: true,
    })
  })

  test('保存されていない（undefined）場合は初期値そのものを返す', () => {
    expect(validateAppSettings(undefined)).toBe(DEFAULT_APP_SETTINGS)
  })

  test('オブジェクトでない値は初期値そのものを返す', () => {
    expect(validateAppSettings(null)).toBe(DEFAULT_APP_SETTINGS)
    expect(validateAppSettings('app')).toBe(DEFAULT_APP_SETTINGS)
    expect(validateAppSettings(1)).toBe(DEFAULT_APP_SETTINGS)
    expect(validateAppSettings(true)).toBe(DEFAULT_APP_SETTINGS)
  })

  test('保存されていない項目だけ初期値を使う', () => {
    expect(validateAppSettings({ notation: 'letter' })).toEqual({
      notation: 'letter',
      autoAdvance: true,
    })
    expect(validateAppSettings({ autoAdvance: false })).toEqual({
      notation: 'solfege',
      autoAdvance: false,
    })
    expect(validateAppSettings({})).toEqual(DEFAULT_APP_SETTINGS)
  })

  test('選択肢に無い表記は初期値に戻す', () => {
    expect(validateAppSettings({ notation: 'german', autoAdvance: false })).toEqual({
      notation: 'solfege',
      autoAdvance: false,
    })
  })

  test('文字列でない表記は初期値に戻す', () => {
    expect(validateAppSettings({ notation: 1 }).notation).toBe('solfege')
    expect(validateAppSettings({ notation: null }).notation).toBe('solfege')
    expect(validateAppSettings({ notation: ['letter'] }).notation).toBe('solfege')
  })

  test('真偽値でない autoAdvance は初期値に戻す', () => {
    expect(validateAppSettings({ notation: 'letter', autoAdvance: 'no' })).toEqual({
      notation: 'letter',
      autoAdvance: true,
    })
    expect(validateAppSettings({ autoAdvance: 0 }).autoAdvance).toBe(true)
    expect(validateAppSettings({ autoAdvance: null }).autoAdvance).toBe(true)
  })

  test('配列は項目を持たないオブジェクトとして扱い，すべて初期値になる', () => {
    expect(validateAppSettings([])).toEqual(DEFAULT_APP_SETTINGS)
  })

  test('余分な項目は結果に含めない', () => {
    expect(validateAppSettings({ notation: 'letter', autoAdvance: false, extra: 1 })).toEqual({
      notation: 'letter',
      autoAdvance: false,
    })
  })
})
