import { describe, expect, test } from 'vitest'
import {
  PITCH_CLASSES,
  formatPitchClass,
  isSameMidis,
  midiToNoteName,
  midiToOctave,
  midiToPitchClass,
  noteNameToMidi,
} from './note.ts'

describe('PITCH_CLASSES', () => {
  test('オクターブを除いた音名は 12 種類で，シャープで統一されている', () => {
    expect(PITCH_CLASSES).toEqual(['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'])
  })
})

describe('midiToNoteName', () => {
  test('C4 = 60（中央のド），A4 = 69 になる', () => {
    expect(midiToNoteName(60)).toBe('C4')
    expect(midiToNoteName(69)).toBe('A4')
  })

  test('使用する音域の端 C2 = 36，C6 = 84 になる', () => {
    expect(midiToNoteName(36)).toBe('C2')
    expect(midiToNoteName(84)).toBe('C6')
  })

  test('黒鍵はシャープで表す', () => {
    expect(midiToNoteName(61)).toBe('C#4')
    expect(midiToNoteName(54)).toBe('F#3')
    expect(midiToNoteName(70)).toBe('A#4')
  })

  test('B と次の C でオクターブ番号が切り替わる', () => {
    expect(midiToNoteName(59)).toBe('B3')
    expect(midiToNoteName(71)).toBe('B4')
    expect(midiToNoteName(72)).toBe('C5')
  })

  test('MIDI ノート番号の両端（0・127）は変換できる', () => {
    expect(midiToNoteName(0)).toBe('C-1')
    expect(midiToNoteName(127)).toBe('G9')
  })

  test('MIDI ノート番号の範囲外・整数でない値は例外になる', () => {
    expect(() => midiToNoteName(-1)).toThrow()
    expect(() => midiToNoteName(128)).toThrow()
    expect(() => midiToNoteName(60.5)).toThrow()
  })
})

describe('midiToPitchClass / midiToOctave', () => {
  test('MIDI ノート番号の範囲外・整数でない値は例外になる', () => {
    for (const midi of [-1, 128, 60.5]) {
      expect(() => midiToPitchClass(midi)).toThrow()
      expect(() => midiToOctave(midi)).toThrow()
    }
  })

  test('オクターブが違っても音名は同じになる', () => {
    expect(midiToPitchClass(36)).toBe('C')
    expect(midiToPitchClass(60)).toBe('C')
    expect(midiToPitchClass(84)).toBe('C')
    expect(midiToPitchClass(66)).toBe('F#')
  })

  test('オクターブ番号は C4 = 中央のド を基準にする', () => {
    expect(midiToOctave(60)).toBe(4)
    expect(midiToOctave(59)).toBe(3)
    expect(midiToOctave(36)).toBe(2)
    expect(midiToOctave(84)).toBe(6)
  })
})

describe('noteNameToMidi', () => {
  test('音名から MIDI ノート番号に変換できる', () => {
    expect(noteNameToMidi('C4')).toBe(60)
    expect(noteNameToMidi('A4')).toBe(69)
    expect(noteNameToMidi('F#3')).toBe(54)
    expect(noteNameToMidi('C2')).toBe(36)
    expect(noteNameToMidi('C6')).toBe(84)
  })

  test('C2〜C6 のすべての音で midiToNoteName と往復できる', () => {
    for (let midi = 36; midi <= 84; midi++) {
      expect(noteNameToMidi(midiToNoteName(midi))).toBe(midi)
    }
  })

  test('MIDI ノート番号の範囲（0〜127）を外れる音名は例外になる', () => {
    expect(() => noteNameToMidi('G#9')).toThrow()
    expect(() => noteNameToMidi('B-2')).toThrow()
  })

  test('不正な音名は例外になる', () => {
    expect(() => noteNameToMidi('H4')).toThrow()
    expect(() => noteNameToMidi('C')).toThrow()
    expect(() => noteNameToMidi('E#4')).toThrow()
    expect(() => noteNameToMidi('Db4')).toThrow()
    expect(() => noteNameToMidi('')).toThrow()
    expect(() => noteNameToMidi('xC4')).toThrow()
    expect(() => noteNameToMidi('C4x')).toThrow()
  })
})

describe('formatPitchClass', () => {
  test('ドレミ表記では日本語の音名にする', () => {
    expect(formatPitchClass('C', 'solfege')).toBe('ド')
    expect(formatPitchClass('D', 'solfege')).toBe('レ')
    expect(formatPitchClass('E', 'solfege')).toBe('ミ')
    expect(formatPitchClass('F', 'solfege')).toBe('ファ')
    expect(formatPitchClass('G', 'solfege')).toBe('ソ')
    expect(formatPitchClass('A', 'solfege')).toBe('ラ')
    expect(formatPitchClass('B', 'solfege')).toBe('シ')
  })

  test('CDE 表記ではアルファベットの音名にする', () => {
    expect(formatPitchClass('C', 'letter')).toBe('C')
    expect(formatPitchClass('F#', 'letter')).toBe('F#')
  })

  test('12 音すべてに表示用の文字列がある', () => {
    for (const pitchClass of PITCH_CLASSES) {
      expect(formatPitchClass(pitchClass, 'solfege')).not.toBe('')
      expect(formatPitchClass(pitchClass, 'letter')).toBe(pitchClass)
    }
    const solfege = PITCH_CLASSES.map((pc) => formatPitchClass(pc, 'solfege'))
    expect(new Set(solfege).size).toBe(12)
  })
})

describe('isSameMidis', () => {
  test('同じ音が同じ順に並んでいれば true', () => {
    expect(isSameMidis([60, 64, 67], [60, 64, 67])).toBe(true)
    expect(isSameMidis([], [])).toBe(true)
  })

  test('1 音でも違えば false', () => {
    expect(isSameMidis([60, 64, 67], [60, 63, 67])).toBe(false)
  })

  test('順番が違えば false', () => {
    expect(isSameMidis([60, 64], [64, 60])).toBe(false)
  })

  test('音の数が違えば false（前の部分が同じでも）', () => {
    expect(isSameMidis([60, 64], [60, 64, 67])).toBe(false)
    expect(isSameMidis([60, 64, 67], [60, 64])).toBe(false)
  })
})
