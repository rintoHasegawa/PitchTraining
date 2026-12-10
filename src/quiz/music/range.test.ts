import { describe, expect, test } from 'vitest'
import { noteNameToMidi } from './note.ts'
import {
  CHORD_ROOT_RANGES,
  INTERVAL_RANGES,
  MELODY_RANGE,
  NOTE_RANGES,
  PIANO_RANGE,
  isInRange,
  isRangeKey,
} from './range.ts'

const midi = noteNameToMidi

describe('PIANO_RANGE', () => {
  test('使用する音域は C2〜C6', () => {
    expect(PIANO_RANGE).toEqual({ lowMidi: midi('C2'), highMidi: midi('C6') })
  })
})

describe('練習ごとの音域', () => {
  test('音程: 狭い C4〜C5，ふつう C3〜C5，広い C2〜C6', () => {
    expect(INTERVAL_RANGES.narrow).toEqual({ lowMidi: midi('C4'), highMidi: midi('C5') })
    expect(INTERVAL_RANGES.normal).toEqual({ lowMidi: midi('C3'), highMidi: midi('C5') })
    expect(INTERVAL_RANGES.wide).toEqual({ lowMidi: midi('C2'), highMidi: midi('C6') })
  })

  test('単音: 狭い C4〜B4，ふつう C3〜B4，広い C2〜B5', () => {
    expect(NOTE_RANGES.narrow).toEqual({ lowMidi: midi('C4'), highMidi: midi('B4') })
    expect(NOTE_RANGES.normal).toEqual({ lowMidi: midi('C3'), highMidi: midi('B4') })
    expect(NOTE_RANGES.wide).toEqual({ lowMidi: midi('C2'), highMidi: midi('B5') })
  })

  test('和音の根音: 狭い C4〜B4，ふつう C3〜B4（広いは無い）', () => {
    expect(CHORD_ROOT_RANGES).toEqual({
      narrow: { lowMidi: midi('C4'), highMidi: midi('B4') },
      normal: { lowMidi: midi('C3'), highMidi: midi('B4') },
    })
  })

  test('メロディ: C4〜C5', () => {
    expect(MELODY_RANGE).toEqual({ lowMidi: midi('C4'), highMidi: midi('C5') })
  })

  test('すべての音域が C2〜C6 の中に収まる', () => {
    const ranges = [
      ...Object.values(INTERVAL_RANGES),
      ...Object.values(NOTE_RANGES),
      ...Object.values(CHORD_ROOT_RANGES),
      MELODY_RANGE,
    ]
    for (const range of ranges) {
      expect(range.lowMidi).toBeGreaterThanOrEqual(PIANO_RANGE.lowMidi)
      expect(range.highMidi).toBeLessThanOrEqual(PIANO_RANGE.highMidi)
    }
  })
})

describe('isInRange', () => {
  test('端の音（C2・C6）は音域に含む', () => {
    expect(isInRange(36, PIANO_RANGE)).toBe(true)
    expect(isInRange(84, PIANO_RANGE)).toBe(true)
  })

  test('端の 1 つ外は音域に含まない', () => {
    expect(isInRange(35, PIANO_RANGE)).toBe(false)
    expect(isInRange(85, PIANO_RANGE)).toBe(false)
  })
})

describe('isRangeKey', () => {
  test('narrow・normal・wide だけが真になる', () => {
    expect(isRangeKey('narrow')).toBe(true)
    expect(isRangeKey('normal')).toBe(true)
    expect(isRangeKey('wide')).toBe(true)
    expect(isRangeKey('huge')).toBe(false)
    expect(isRangeKey(undefined)).toBe(false)
  })
})
