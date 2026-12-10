import { describe, expect, test } from 'vitest'
import { DEFAULT_CHORD_SETTINGS, validateChordSettings } from './settings.ts'

describe('DEFAULT_CHORD_SETTINGS', () => {
  test('初期値は メジャー・マイナー・ディミニッシュ・オーギュメント，同時，基本形のみ，ふつう', () => {
    expect(DEFAULT_CHORD_SETTINGS).toEqual({
      chords: ['maj', 'min', 'dim', 'aug'],
      directions: ['harmonic'],
      inversionMode: 'rootPosition',
      range: 'normal',
      showNoteNames: true,
    })
  })
})

describe('validateChordSettings', () => {
  test('正しい設定はそのまま使う', () => {
    const settings = {
      chords: ['sus4', 'm7', 'dim7'],
      directions: ['harmonic', 'arpeggio'],
      inversionMode: 'withInversions',
      range: 'narrow',
      showNoteNames: false,
    }
    expect(validateChordSettings(settings)).toEqual(settings)
  })

  test('保存されていない（undefined）場合はすべて初期値を使う', () => {
    expect(validateChordSettings(undefined)).toEqual(DEFAULT_CHORD_SETTINGS)
  })

  test('オブジェクトでない値はすべて初期値に戻す', () => {
    expect(validateChordSettings(null)).toEqual(DEFAULT_CHORD_SETTINGS)
    expect(validateChordSettings('chord')).toEqual(DEFAULT_CHORD_SETTINGS)
    expect(validateChordSettings(3)).toEqual(DEFAULT_CHORD_SETTINGS)
  })

  test('保存されていない項目だけ初期値を使う', () => {
    expect(validateChordSettings({ inversionMode: 'withInversions' })).toEqual({
      ...DEFAULT_CHORD_SETTINGS,
      inversionMode: 'withInversions',
    })
  })

  test('出題する和音がちょうど 2 つなら有効', () => {
    expect(validateChordSettings({ chords: ['maj7', '7'] }).chords).toEqual(['maj7', '7'])
  })

  test('出題する和音が 1 つだけなら，その項目だけ初期値に戻す', () => {
    expect(
      validateChordSettings({
        chords: ['m7'],
        directions: ['arpeggio'],
        inversionMode: 'withInversions',
        range: 'narrow',
      }),
    ).toEqual({
      chords: DEFAULT_CHORD_SETTINGS.chords,
      directions: ['arpeggio'],
      inversionMode: 'withInversions',
      range: 'narrow',
      showNoteNames: true,
    })
  })

  test('選択肢に無い和音を除いて 2 つ未満なら初期値に戻す', () => {
    expect(validateChordSettings({ chords: ['maj', 'add9', 7] }).chords).toEqual(
      DEFAULT_CHORD_SETTINGS.chords,
    )
  })

  test('同じ和音が重複していても 1 つと数える', () => {
    expect(validateChordSettings({ chords: ['min', 'min'] }).chords).toEqual(
      DEFAULT_CHORD_SETTINGS.chords,
    )
  })

  test('出題する和音が配列でなければ初期値に戻す', () => {
    expect(validateChordSettings({ chords: 'maj,min' }).chords).toEqual(
      DEFAULT_CHORD_SETTINGS.chords,
    )
  })

  test('鳴らし方は 1 つでも有効', () => {
    expect(validateChordSettings({ directions: ['arpeggio'] }).directions).toEqual(['arpeggio'])
  })

  test('鳴らし方が空・選択肢に無い値だけなら初期値（同時）に戻す', () => {
    expect(validateChordSettings({ directions: [] }).directions).toEqual(['harmonic'])
    expect(validateChordSettings({ directions: ['broken'] }).directions).toEqual(['harmonic'])
  })

  test('選択肢に無い転回形は初期値（基本形のみ）に戻す', () => {
    expect(validateChordSettings({ inversionMode: 'all' }).inversionMode).toBe('rootPosition')
  })

  test('根音の音域に「広い」は無いため，初期値（ふつう）に戻す', () => {
    expect(validateChordSettings({ chords: ['maj', 'min'], range: 'wide' })).toEqual({
      ...DEFAULT_CHORD_SETTINGS,
      chords: ['maj', 'min'],
      range: 'normal',
    })
  })
})

describe('validateChordSettings の構成音の表示', () => {
  test('真偽値でなければ初期値（表示する）に戻す', () => {
    const settings = validateChordSettings({ ...DEFAULT_CHORD_SETTINGS, showNoteNames: 1 })
    expect(settings.showNoteNames).toBe(true)
  })

  test('「表示しない」は保存した値のまま使う', () => {
    const settings = validateChordSettings({ ...DEFAULT_CHORD_SETTINGS, showNoteNames: false })
    expect(settings.showNoteNames).toBe(false)
  })
})
