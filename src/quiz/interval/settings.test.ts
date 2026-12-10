import { describe, expect, test } from 'vitest'
import { DEFAULT_INTERVAL_SETTINGS, validateIntervalSettings } from './settings.ts'

describe('DEFAULT_INTERVAL_SETTINGS', () => {
  test('初期値は 長 2 度・長 3 度・完全 4 度・完全 5 度・完全 8 度，上行，ふつう', () => {
    expect(DEFAULT_INTERVAL_SETTINGS).toEqual({
      intervals: ['M2', 'M3', 'P4', 'P5', 'P8'],
      directions: ['ascending'],
      range: 'normal',
      showNoteNames: true,
    })
  })
})

describe('validateIntervalSettings', () => {
  test('正しい設定はそのまま使う', () => {
    const settings = {
      intervals: ['m2', 'A4', 'M7'],
      directions: ['descending', 'harmonic'],
      range: 'wide',
      showNoteNames: false,
    }
    expect(validateIntervalSettings(settings)).toEqual(settings)
  })

  test('保存されていない（undefined）場合はすべて初期値を使う', () => {
    expect(validateIntervalSettings(undefined)).toEqual(DEFAULT_INTERVAL_SETTINGS)
  })

  test('オブジェクトでない値はすべて初期値に戻す', () => {
    expect(validateIntervalSettings(null)).toEqual(DEFAULT_INTERVAL_SETTINGS)
    expect(validateIntervalSettings('interval')).toEqual(DEFAULT_INTERVAL_SETTINGS)
    expect(validateIntervalSettings(42)).toEqual(DEFAULT_INTERVAL_SETTINGS)
  })

  test('保存されていない項目だけ初期値を使う', () => {
    expect(validateIntervalSettings({ range: 'wide' })).toEqual({
      ...DEFAULT_INTERVAL_SETTINGS,
      range: 'wide',
    })
  })

  test('出題する音程がちょうど 2 つなら有効', () => {
    const result = validateIntervalSettings({
      intervals: ['m3', 'P5'],
      directions: ['ascending'],
      range: 'normal',
    })
    expect(result.intervals).toEqual(['m3', 'P5'])
  })

  test('出題する音程が 1 つだけなら，その項目だけ初期値に戻す', () => {
    const result = validateIntervalSettings({
      intervals: ['P5'],
      directions: ['harmonic'],
      range: 'narrow',
    })
    expect(result).toEqual({
      intervals: DEFAULT_INTERVAL_SETTINGS.intervals,
      directions: ['harmonic'],
      range: 'narrow',
      showNoteNames: true,
    })
  })

  test('出題する音程が空なら初期値に戻す', () => {
    expect(validateIntervalSettings({ intervals: [] }).intervals).toEqual(
      DEFAULT_INTERVAL_SETTINGS.intervals,
    )
  })

  test('選択肢に無い音程を除いて 2 つ未満になるなら初期値に戻す', () => {
    expect(validateIntervalSettings({ intervals: ['P5', 'X9', 7] }).intervals).toEqual(
      DEFAULT_INTERVAL_SETTINGS.intervals,
    )
  })

  test('同じ音程が重複していても 1 つと数える', () => {
    expect(validateIntervalSettings({ intervals: ['P5', 'P5'] }).intervals).toEqual(
      DEFAULT_INTERVAL_SETTINGS.intervals,
    )
  })

  test('出題する音程が配列でなければ初期値に戻す', () => {
    expect(validateIntervalSettings({ intervals: 'P5,P8' }).intervals).toEqual(
      DEFAULT_INTERVAL_SETTINGS.intervals,
    )
  })

  test('鳴らし方が空なら初期値（上行）に戻す', () => {
    const result = validateIntervalSettings({
      intervals: ['m2', 'M2'],
      directions: [],
      range: 'wide',
    })
    expect(result).toEqual({
      intervals: ['m2', 'M2'],
      directions: ['ascending'],
      range: 'wide',
      showNoteNames: true,
    })
  })

  test('選択肢に無い鳴らし方だけなら初期値に戻す', () => {
    expect(validateIntervalSettings({ directions: ['up'] }).directions).toEqual(['ascending'])
  })

  test('鳴らし方は 1 つでも有効', () => {
    expect(validateIntervalSettings({ directions: ['descending'] }).directions).toEqual([
      'descending',
    ])
  })

  test('選択肢に無い音域は初期値（ふつう）に戻す', () => {
    const result = validateIntervalSettings({
      intervals: ['m2', 'M2'],
      directions: ['harmonic'],
      range: 'huge',
    })
    expect(result).toEqual({
      intervals: ['m2', 'M2'],
      directions: ['harmonic'],
      range: 'normal',
      showNoteNames: true,
    })
  })
})

describe('validateIntervalSettings の音名の表示', () => {
  test('真偽値でなければ初期値（表示する）に戻す', () => {
    const settings = validateIntervalSettings({
      ...DEFAULT_INTERVAL_SETTINGS,
      showNoteNames: 'yes',
    })
    expect(settings.showNoteNames).toBe(true)
  })

  test('「表示しない」は保存した値のまま使う', () => {
    const settings = validateIntervalSettings({
      ...DEFAULT_INTERVAL_SETTINGS,
      showNoteNames: false,
    })
    expect(settings.showNoteNames).toBe(false)
  })
})
