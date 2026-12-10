import { describe, expect, test } from 'vitest'
import { INTERVAL_KEYS, INTERVAL_NAMES, INTERVAL_SEMITONES, isIntervalKey } from './interval.ts'

// SPEC_02「音程」の表と SPEC_03「問題の表現」の正解のキー
const SPEC_INTERVALS = [
  { key: 'm2', semitones: 1, name: '短 2 度' },
  { key: 'M2', semitones: 2, name: '長 2 度' },
  { key: 'm3', semitones: 3, name: '短 3 度' },
  { key: 'M3', semitones: 4, name: '長 3 度' },
  { key: 'P4', semitones: 5, name: '完全 4 度' },
  { key: 'A4', semitones: 6, name: '増 4 度' },
  { key: 'P5', semitones: 7, name: '完全 5 度' },
  { key: 'm6', semitones: 8, name: '短 6 度' },
  { key: 'M6', semitones: 9, name: '長 6 度' },
  { key: 'm7', semitones: 10, name: '短 7 度' },
  { key: 'M7', semitones: 11, name: '長 7 度' },
  { key: 'P8', semitones: 12, name: '完全 8 度' },
] as const

describe('INTERVAL_KEYS', () => {
  test('仕様の 12 種類のキーを，間隔の狭い順に持つ', () => {
    expect(INTERVAL_KEYS).toEqual(SPEC_INTERVALS.map((i) => i.key))
  })
})

describe('INTERVAL_SEMITONES / INTERVAL_NAMES', () => {
  test.each(SPEC_INTERVALS)(
    '$key は半音 $semitones 個で，名前は「$name」',
    ({ key, semitones, name }) => {
      expect(INTERVAL_SEMITONES[key]).toBe(semitones)
      expect(INTERVAL_NAMES[key]).toBe(name)
    },
  )
})

describe('isIntervalKey', () => {
  test('仕様のキーは真になる', () => {
    for (const key of INTERVAL_KEYS) {
      expect(isIntervalKey(key)).toBe(true)
    }
  })

  test('仕様に無い値は偽になる', () => {
    expect(isIntervalKey('p5')).toBe(false)
    expect(isIntervalKey('d5')).toBe(false)
    expect(isIntervalKey('')).toBe(false)
    expect(isIntervalKey(7)).toBe(false)
    expect(isIntervalKey(null)).toBe(false)
    expect(isIntervalKey(undefined)).toBe(false)
  })
})
