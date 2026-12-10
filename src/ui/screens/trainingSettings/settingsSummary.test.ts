import { describe, expect, test } from 'vitest'
import { DEFAULT_CHORD_SETTINGS } from '../../../quiz/chord/settings.ts'
import { DEFAULT_MELODY_SETTINGS } from '../../../quiz/melody/settings.ts'
import { DEFAULT_NOTE_SETTINGS } from '../../../quiz/note/settings.ts'
import {
  summarizeChordSettings,
  summarizeMelodySettings,
  summarizeNoteSettings,
} from './settingsSummary.ts'

describe('summarizeNoteSettings', () => {
  test('初期設定は「7 音・基準音あり」', () => {
    expect(summarizeNoteSettings(DEFAULT_NOTE_SETTINGS)).toBe('7 音・基準音あり')
  })

  test('基準音なしで 2 音なら「2 音・基準音なし」', () => {
    expect(
      summarizeNoteSettings({
        ...DEFAULT_NOTE_SETTINGS,
        pitchClasses: ['C', 'G'],
        hasReference: false,
      }),
    ).toBe('2 音・基準音なし')
  })
})

describe('summarizeChordSettings', () => {
  test('初期設定は「4 種類・同時」', () => {
    expect(summarizeChordSettings(DEFAULT_CHORD_SETTINGS)).toBe('4 種類・同時')
  })

  test('鳴らし方を両方選ぶと「4 種類・同時／分散」', () => {
    expect(
      summarizeChordSettings({ ...DEFAULT_CHORD_SETTINGS, directions: ['harmonic', 'arpeggio'] }),
    ).toBe('4 種類・同時／分散')
  })

  test('分散だけなら「2 種類・分散」', () => {
    expect(
      summarizeChordSettings({
        ...DEFAULT_CHORD_SETTINGS,
        chords: ['maj', 'min'],
        directions: ['arpeggio'],
      }),
    ).toBe('2 種類・分散')
  })
})

describe('summarizeMelodySettings', () => {
  test('初期設定は「3 音・3 度まで」', () => {
    expect(summarizeMelodySettings(DEFAULT_MELODY_SETTINGS)).toBe('3 音・3 度まで')
  })

  test.each([
    [5, 'fifth', '5 音・5 度まで'],
    [8, 'octave', '8 音・オクターブまで'],
  ] as const)('%s 音・%s は「%s」', (length, leapLimit, label) => {
    expect(summarizeMelodySettings({ ...DEFAULT_MELODY_SETTINGS, length, leapLimit })).toBe(label)
  })
})
