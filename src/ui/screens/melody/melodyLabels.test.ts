import { afterEach, describe, expect, test, vi } from 'vitest'
import { formatMelodyAnswerKeyLabel, formatMelodyKey, formatMelodyMidi } from './melodyLabels.ts'

describe('formatMelodyMidi', () => {
  test('ドレミ表記では C4〜B4 をドからシで表示する', () => {
    expect([60, 62, 64, 65, 67, 69, 71].map((midi) => formatMelodyMidi(midi, 'solfege'))).toEqual([
      'ド',
      'レ',
      'ミ',
      'ファ',
      'ソ',
      'ラ',
      'シ',
    ])
  })

  test('上のド（C5）は「高いド」と表示する', () => {
    expect(formatMelodyMidi(72, 'solfege')).toBe('高いド')
  })

  test('CDE 表記では C4 を「C」，C5 を「高いC」と表示する', () => {
    expect(formatMelodyMidi(60, 'letter')).toBe('C')
    expect(formatMelodyMidi(72, 'letter')).toBe('高いC')
  })
})

describe('formatMelodyKey', () => {
  test.each([
    ['len3', '3 音'],
    ['len5', '5 音'],
    ['len8', '8 音'],
  ])('%s は「%s」と表示する', (key, label) => {
    expect(formatMelodyKey(key)).toBe(label)
  })

  test('形が違うキーはそのまま返す', () => {
    expect(formatMelodyKey('P5')).toBe('P5')
    expect(formatMelodyKey('len')).toBe('len')
  })
})

describe('formatMelodyAnswerKeyLabel', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  test('回答のキーを「ド・レ・ミ」の形で表示する', () => {
    expect(formatMelodyAnswerKeyLabel('C4,D4,E4', 'solfege')).toBe('ド・レ・ミ')
  })

  test('上のドを含む回答は「高いド」と表示する', () => {
    expect(formatMelodyAnswerKeyLabel('G4,B4,C5', 'solfege')).toBe('ソ・シ・高いド')
  })

  test('CDE 表記では「C・D・E」の形で表示する', () => {
    expect(formatMelodyAnswerKeyLabel('C4,D4,E4', 'letter')).toBe('C・D・E')
  })

  test('音名として読めないキーはそのまま返す', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    expect(formatMelodyAnswerKeyLabel('C4,XX,E4', 'solfege')).toBe('C4,XX,E4')
  })
})
