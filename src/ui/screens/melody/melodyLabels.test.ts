import { afterEach, describe, expect, test, vi } from 'vitest'
import {
  formatMelodyAnswerKeyLabel,
  formatMelodyKey,
  formatMelodyKeyName,
  formatMelodyMidi,
} from './melodyLabels.ts'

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

describe('formatMelodyMidi（音域の区別）', () => {
  test('3 オクターブ目の音には「低い」を付ける（C3〜B3）', () => {
    expect(formatMelodyMidi(48, 'solfege')).toBe('低いド')
    expect(formatMelodyMidi(55, 'solfege')).toBe('低いソ')
    expect(formatMelodyMidi(59, 'solfege')).toBe('低いシ')
  })

  test('4 オクターブ目の音は無印（C4・B4 の両端を含む）', () => {
    expect(formatMelodyMidi(60, 'solfege')).toBe('ド')
    expect(formatMelodyMidi(67, 'solfege')).toBe('ソ')
    expect(formatMelodyMidi(71, 'solfege')).toBe('シ')
  })

  test('5 オクターブ目の音には「高い」を付ける（C5〜B5）', () => {
    expect(formatMelodyMidi(72, 'solfege')).toBe('高いド')
    expect(formatMelodyMidi(79, 'solfege')).toBe('高いソ')
    expect(formatMelodyMidi(83, 'solfege')).toBe('高いシ')
  })

  test('半音は # で表す（例: 低いファ#・ラ#・高いド#）', () => {
    expect(formatMelodyMidi(54, 'solfege')).toBe('低いファ#')
    expect(formatMelodyMidi(70, 'solfege')).toBe('ラ#')
    expect(formatMelodyMidi(73, 'solfege')).toBe('高いド#')
  })

  test('CDE 表記でも「低い」「高い」を付ける', () => {
    expect(formatMelodyMidi(55, 'letter')).toBe('低いG')
    expect(formatMelodyMidi(67, 'letter')).toBe('G')
    expect(formatMelodyMidi(79, 'letter')).toBe('高いG')
  })
})

describe('formatMelodyKeyName', () => {
  test('長音階は「調: ソ長調」の形で表示する', () => {
    expect(formatMelodyKeyName('major', 7, 'solfege')).toBe('調: ソ長調')
    expect(formatMelodyKeyName('major', 0, 'solfege')).toBe('調: ド長調')
  })

  test('短音階は「調: ラ短調」の形で表示する', () => {
    expect(formatMelodyKeyName('minor', 9, 'solfege')).toBe('調: ラ短調')
    expect(formatMelodyKeyName('minor', 0, 'solfege')).toBe('調: ド短調')
  })

  test('主音が半音の調は # で表す（主音 B♭ は「ラ#長調」）', () => {
    expect(formatMelodyKeyName('major', 10, 'solfege')).toBe('調: ラ#長調')
  })

  test('主音 B（11）は「シ」', () => {
    expect(formatMelodyKeyName('minor', 11, 'solfege')).toBe('調: シ短調')
  })

  test('CDE 表記では「調: G長調」の形で表示する', () => {
    expect(formatMelodyKeyName('major', 7, 'letter')).toBe('調: G長調')
    expect(formatMelodyKeyName('minor', 9, 'letter')).toBe('調: A短調')
  })

  test('半音階では調を表示しない（null）', () => {
    expect(formatMelodyKeyName('chromatic', 0, 'solfege')).toBeNull()
    expect(formatMelodyKeyName('chromatic', 0, 'letter')).toBeNull()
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
