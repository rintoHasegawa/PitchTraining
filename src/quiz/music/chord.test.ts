import { describe, expect, test } from 'vitest'
import {
  CHORD_KEYS,
  CHORD_NAMES,
  CHORD_TONES,
  buildChordMidis,
  chordInversionCount,
  isChordKey,
} from './chord.ts'

// SPEC_02「和音の種類」の表と SPEC_03「問題の表現」の正解のキー
const SPEC_CHORDS = [
  { key: 'maj', name: 'メジャー', tones: [0, 4, 7] },
  { key: 'min', name: 'マイナー', tones: [0, 3, 7] },
  { key: 'dim', name: 'ディミニッシュ', tones: [0, 3, 6] },
  { key: 'aug', name: 'オーギュメント', tones: [0, 4, 8] },
  { key: 'sus4', name: 'サスフォー', tones: [0, 5, 7] },
  { key: 'maj7', name: 'メジャーセブンス', tones: [0, 4, 7, 11] },
  { key: '7', name: 'セブンス', tones: [0, 4, 7, 10] },
  { key: 'm7', name: 'マイナーセブンス', tones: [0, 3, 7, 10] },
  { key: 'm7b5', name: 'マイナーセブンスフラットファイブ', tones: [0, 3, 6, 10] },
  { key: 'dim7', name: 'ディミニッシュセブンス', tones: [0, 3, 6, 9] },
] as const

describe('CHORD_KEYS', () => {
  test('仕様の 10 種類のキーを持つ', () => {
    expect(CHORD_KEYS).toEqual(SPEC_CHORDS.map((c) => c.key))
  })
})

describe('CHORD_TONES / CHORD_NAMES', () => {
  test.each(SPEC_CHORDS)('$key（$name）の構成音は根音から $tones', ({ key, name, tones }) => {
    expect(CHORD_TONES[key]).toEqual(tones)
    expect(CHORD_NAMES[key]).toBe(name)
  })
})

describe('isChordKey', () => {
  test('仕様のキーは真，それ以外は偽になる', () => {
    for (const key of CHORD_KEYS) {
      expect(isChordKey(key)).toBe(true)
    }
    expect(isChordKey('major')).toBe(false)
    expect(isChordKey(7)).toBe(false)
    expect(isChordKey(null)).toBe(false)
  })
})

describe('chordInversionCount', () => {
  test('3 和音は基本形を含めて 3 通り，4 和音は 4 通り', () => {
    expect(chordInversionCount('maj')).toBe(3)
    expect(chordInversionCount('sus4')).toBe(3)
    expect(chordInversionCount('maj7')).toBe(4)
    expect(chordInversionCount('dim7')).toBe(4)
  })
})

describe('buildChordMidis', () => {
  test('基本形は根音に構成音の半音数を足した音になる', () => {
    expect(buildChordMidis(60, 'maj', 0)).toEqual([60, 64, 67])
    expect(buildChordMidis(60, 'm7', 0)).toEqual([60, 63, 67, 70])
  })

  test('第 1 転回形は一番下の音が 1 オクターブ上に移る', () => {
    expect(buildChordMidis(60, 'maj', 1)).toEqual([64, 67, 72])
  })

  test('第 2 転回形は下から 2 つの音が 1 オクターブ上に移る', () => {
    expect(buildChordMidis(60, 'maj', 2)).toEqual([67, 72, 76])
  })

  test('4 和音の第 3 転回形は 7 度の音が一番下になる', () => {
    expect(buildChordMidis(60, '7', 3)).toEqual([70, 72, 76, 79])
  })

  test('転回形でも音名の構成は基本形と同じで，低い順に並ぶ', () => {
    for (const key of CHORD_KEYS) {
      const base = buildChordMidis(48, key, 0).map((m) => m % 12)
      for (let inversion = 0; inversion < chordInversionCount(key); inversion++) {
        const midis = buildChordMidis(48, key, inversion)
        expect(midis).toEqual([...midis].sort((a, b) => a - b))
        expect(new Set(midis.map((m) => m % 12))).toEqual(new Set(base))
        expect(midis).toHaveLength(base.length)
      }
    }
  })

  test('転回形の番号が範囲外・整数でない場合は例外になる', () => {
    expect(() => buildChordMidis(60, 'maj', 3)).toThrow()
    expect(() => buildChordMidis(60, 'maj', -1)).toThrow()
    expect(() => buildChordMidis(60, 'maj7', 4)).toThrow()
    expect(() => buildChordMidis(60, 'maj', 0.5)).toThrow()
  })
})
