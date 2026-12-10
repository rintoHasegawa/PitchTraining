import { describe, expect, test } from 'vitest'
import { DEFAULT_NOTE_SETTINGS, validateNoteSettings } from './settings.ts'

describe('DEFAULT_NOTE_SETTINGS', () => {
  test('初期値は 白鍵の 7 音，基準音あり，狭い', () => {
    expect(DEFAULT_NOTE_SETTINGS).toEqual({
      pitchClasses: ['C', 'D', 'E', 'F', 'G', 'A', 'B'],
      hasReference: true,
      range: 'narrow',
    })
  })
})

describe('validateNoteSettings', () => {
  test('正しい設定はそのまま使う', () => {
    const settings = { pitchClasses: ['C#', 'F#', 'A#'], hasReference: false, range: 'wide' }
    expect(validateNoteSettings(settings)).toEqual(settings)
  })

  test('保存されていない（undefined）場合はすべて初期値を使う', () => {
    expect(validateNoteSettings(undefined)).toEqual(DEFAULT_NOTE_SETTINGS)
  })

  test('オブジェクトでない値はすべて初期値に戻す', () => {
    expect(validateNoteSettings(null)).toEqual(DEFAULT_NOTE_SETTINGS)
    expect(validateNoteSettings('note')).toEqual(DEFAULT_NOTE_SETTINGS)
    expect(validateNoteSettings(1)).toEqual(DEFAULT_NOTE_SETTINGS)
  })

  test('保存されていない項目だけ初期値を使う', () => {
    expect(validateNoteSettings({ hasReference: false })).toEqual({
      ...DEFAULT_NOTE_SETTINGS,
      hasReference: false,
    })
  })

  test('出題する音がちょうど 2 つなら有効', () => {
    expect(validateNoteSettings({ pitchClasses: ['C', 'G'] }).pitchClasses).toEqual(['C', 'G'])
  })

  test('出題する音が 1 つだけなら，その項目だけ初期値に戻す', () => {
    expect(
      validateNoteSettings({ pitchClasses: ['C'], hasReference: false, range: 'normal' }),
    ).toEqual({
      pitchClasses: DEFAULT_NOTE_SETTINGS.pitchClasses,
      hasReference: false,
      range: 'normal',
    })
  })

  test('出題する音が空なら初期値に戻す', () => {
    expect(validateNoteSettings({ pitchClasses: [] }).pitchClasses).toEqual(
      DEFAULT_NOTE_SETTINGS.pitchClasses,
    )
  })

  test('選択肢に無い音名（フラット表記を含む）を除いて 2 つ未満なら初期値に戻す', () => {
    expect(validateNoteSettings({ pitchClasses: ['C', 'Db', 'H', 60] }).pitchClasses).toEqual(
      DEFAULT_NOTE_SETTINGS.pitchClasses,
    )
  })

  test('同じ音名が重複していても 1 つと数える', () => {
    expect(validateNoteSettings({ pitchClasses: ['E', 'E'] }).pitchClasses).toEqual(
      DEFAULT_NOTE_SETTINGS.pitchClasses,
    )
  })

  test('出題する音が配列でなければ初期値に戻す', () => {
    expect(validateNoteSettings({ pitchClasses: 'C,D' }).pitchClasses).toEqual(
      DEFAULT_NOTE_SETTINGS.pitchClasses,
    )
  })

  test('基準音が真偽値でなければ初期値（あり）に戻す', () => {
    expect(validateNoteSettings({ hasReference: 'false' }).hasReference).toBe(true)
    expect(validateNoteSettings({ hasReference: 0 }).hasReference).toBe(true)
  })

  test('選択肢に無い音域は初期値（狭い）に戻す', () => {
    expect(validateNoteSettings({ pitchClasses: ['C', 'D'], range: 'huge' })).toEqual({
      ...DEFAULT_NOTE_SETTINGS,
      pitchClasses: ['C', 'D'],
      range: 'narrow',
    })
  })
})
