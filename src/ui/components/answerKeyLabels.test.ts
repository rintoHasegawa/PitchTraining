import { describe, expect, test } from 'vitest'
import { formatChordKey, formatNoteKey } from './answerKeyLabels.ts'

describe('formatNoteKey', () => {
  test('ドレミ表記ではシャープの音名を「ファ#」と表示する', () => {
    expect(formatNoteKey('F#', 'solfege')).toBe('ファ#')
  })

  test('CDE 表記ではそのまま「F#」と表示する', () => {
    expect(formatNoteKey('F#', 'letter')).toBe('F#')
  })

  test('音名でないキーはそのまま返す', () => {
    expect(formatNoteKey('Gb', 'solfege')).toBe('Gb')
    expect(formatNoteKey('', 'letter')).toBe('')
  })
})

describe('formatChordKey', () => {
  test('和音のキーを名前にする', () => {
    expect(formatChordKey('m7')).toBe('マイナーセブンス')
    expect(formatChordKey('maj')).toBe('メジャー')
    expect(formatChordKey('7')).toBe('セブンス')
  })

  test('和音のキーでないものはそのまま返す', () => {
    expect(formatChordKey('m9')).toBe('m9')
    expect(formatChordKey('')).toBe('')
  })
})
