import { describe, expect, test } from 'vitest'
import { DEFAULT_MELODY_SETTINGS, validateMelodySettings } from './settings.ts'

describe('DEFAULT_MELODY_SETTINGS', () => {
  test('初期値は 3 音，3 度まで，ふつう，最初の音を表示する', () => {
    expect(DEFAULT_MELODY_SETTINGS).toEqual({
      length: 3,
      leapLimit: 'third',
      tempo: 'normal',
      isFirstNoteShown: true,
    })
  })
})

describe('validateMelodySettings', () => {
  test('正しい設定はそのまま使う', () => {
    const settings = { length: 8, leapLimit: 'octave', tempo: 'fast', isFirstNoteShown: false }
    expect(validateMelodySettings(settings)).toEqual(settings)
  })

  test('保存されていない（undefined）場合はすべて初期値を使う', () => {
    expect(validateMelodySettings(undefined)).toEqual(DEFAULT_MELODY_SETTINGS)
  })

  test('オブジェクトでない値はすべて初期値に戻す', () => {
    expect(validateMelodySettings(null)).toEqual(DEFAULT_MELODY_SETTINGS)
    expect(validateMelodySettings('melody')).toEqual(DEFAULT_MELODY_SETTINGS)
    expect(validateMelodySettings(5)).toEqual(DEFAULT_MELODY_SETTINGS)
  })

  test('保存されていない項目だけ初期値を使う', () => {
    expect(validateMelodySettings({ tempo: 'slow' })).toEqual({
      ...DEFAULT_MELODY_SETTINGS,
      tempo: 'slow',
    })
  })

  test('音の数は端の 3 と 8 を含めて有効', () => {
    expect(validateMelodySettings({ length: 3 }).length).toBe(3)
    expect(validateMelodySettings({ length: 8 }).length).toBe(8)
  })

  test('音の数が 3〜8 の外なら，その項目だけ初期値に戻す', () => {
    expect(validateMelodySettings({ length: 2, leapLimit: 'fifth' })).toEqual({
      ...DEFAULT_MELODY_SETTINGS,
      leapLimit: 'fifth',
    })
    expect(validateMelodySettings({ length: 9 }).length).toBe(3)
  })

  test('音の数が整数でない・数値でないなら初期値に戻す', () => {
    expect(validateMelodySettings({ length: 4.5 }).length).toBe(3)
    expect(validateMelodySettings({ length: '5' }).length).toBe(3)
  })

  test('選択肢に無い跳躍の上限は初期値（3 度まで）に戻す', () => {
    expect(validateMelodySettings({ leapLimit: 'sixth' }).leapLimit).toBe('third')
  })

  test('選択肢に無い速さは初期値（ふつう）に戻す', () => {
    expect(validateMelodySettings({ tempo: 0.6 }).tempo).toBe('normal')
  })

  test('最初の音の表示が真偽値でなければ初期値（する）に戻す', () => {
    expect(validateMelodySettings({ isFirstNoteShown: 'no' }).isFirstNoteShown).toBe(true)
  })
})
