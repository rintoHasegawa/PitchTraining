import { describe, expect, test } from 'vitest'
import { INTERVAL_KEYS, INTERVAL_SEMITONES } from '../music/interval.ts'
import type { IntervalKey } from '../music/interval.ts'
import { createSeededRandom } from '../music/random.ts'
import { generateMany } from '../../test/generateMany.ts'
import { buildIntervalNotes, generateIntervalQuestion } from './generate.ts'
import type { IntervalQuestion } from './generate.ts'
import { DEFAULT_INTERVAL_SETTINGS } from './settings.ts'
import type { IntervalSettings } from './settings.ts'

const C2 = 36
const C3 = 48
const C4 = 60
const C5 = 72
const C6 = 84

const RANGES = {
  narrow: { low: C4, high: C5 },
  normal: { low: C3, high: C5 },
  wide: { low: C2, high: C6 },
} as const

function settingsWith(overrides: Partial<IntervalSettings>): IntervalSettings {
  return { ...DEFAULT_INTERVAL_SETTINGS, ...overrides }
}

function midisOf(question: IntervalQuestion): number[] {
  return question.notes.map((note) => note.midi)
}

describe('buildIntervalNotes', () => {
  test('上行では 1 音目より 2 音目が音程の半音数だけ高い', () => {
    const notes = buildIntervalNotes(C4, 'P5', 'ascending')
    expect(notes.map((n) => n.midi)).toEqual([C4, C4 + 7])
  })

  test('下行では 1 音目より 2 音目が音程の半音数だけ低い', () => {
    const notes = buildIntervalNotes(C4, 'M3', 'descending')
    expect(notes.map((n) => n.midi)).toEqual([C4, C4 - 4])
  })

  test.each([
    ['上行', 'ascending'],
    ['下行', 'descending'],
  ] as const)('%sは 1 音目を 1.0 秒，続けて 2 音目を 1.0 秒鳴らす', (_label, direction) => {
    const notes = buildIntervalNotes(C4, 'P4', direction)
    expect(notes).toHaveLength(2)
    expect(notes[0]).toMatchObject({ startSec: 0, durationSec: 1.0 })
    expect(notes[1]).toMatchObject({ startSec: 1.0, durationSec: 1.0 })
  })

  test('同時では 2 音を同時に 1.5 秒鳴らし，低い方が 1 音目の高さ', () => {
    const notes = buildIntervalNotes(C4, 'P8', 'harmonic')
    expect(notes).toEqual([
      { midi: C4, startSec: 0, durationSec: 1.5 },
      { midi: C4 + 12, startSec: 0, durationSec: 1.5 },
    ])
  })

  test('同じ 1 音目・鳴らし方で別の音程を鳴らせる（回答後の選択肢タップ）', () => {
    for (const key of INTERVAL_KEYS) {
      const notes = buildIntervalNotes(C4, key, 'ascending')
      expect(notes[0].midi).toBe(C4)
      expect(notes[1].midi - notes[0].midi).toBe(INTERVAL_SEMITONES[key])
    }
  })
})

describe('generateIntervalQuestion', () => {
  test('練習の種類は interval', () => {
    const question = generateIntervalQuestion(
      DEFAULT_INTERVAL_SETTINGS,
      createSeededRandom(1),
      null,
    )
    expect(question.training).toBe('interval')
  })

  test('鳴らす 2 音の差が正解の音程の半音数と一致する', () => {
    const settings = settingsWith({
      intervals: INTERVAL_KEYS,
      directions: ['ascending', 'descending', 'harmonic'],
      range: 'wide',
    })
    for (const question of generateMany(
      generateIntervalQuestion,
      settings,
      createSeededRandom(11),
      500,
    )) {
      const [a, b] = midisOf(question)
      expect(Math.abs(b - a)).toBe(INTERVAL_SEMITONES[question.questionKey])
    }
  })

  test('正解のキーは設定で有効にした音程の中から選ばれる', () => {
    const settings = settingsWith({ intervals: ['m3', 'A4', 'M7'] })
    for (const question of generateMany(
      generateIntervalQuestion,
      settings,
      createSeededRandom(5),
      300,
    )) {
      expect(['m3', 'A4', 'M7']).toContain(question.questionKey)
    }
  })

  test('有効にした音程はほぼ等しい確率で選ばれる', () => {
    const settings = settingsWith({ intervals: ['M2', 'P5', 'P8'], range: 'normal' })
    const counts: Partial<Record<IntervalKey, number>> = {}
    const total = 6000
    for (const question of generateMany(
      generateIntervalQuestion,
      settings,
      createSeededRandom(2024),
      total,
    )) {
      counts[question.questionKey] = (counts[question.questionKey] ?? 0) + 1
    }
    for (const key of ['M2', 'P5', 'P8'] as const) {
      const ratio = (counts[key] ?? 0) / total
      expect(ratio).toBeGreaterThan(0.3)
      expect(ratio).toBeLessThan(0.37)
    }
  })

  for (const [rangeKey, range] of Object.entries(RANGES)) {
    test(`音域「${rangeKey}」では鳴らす音がすべて音域内（端を含む）に収まる`, () => {
      const settings = settingsWith({
        intervals: INTERVAL_KEYS,
        directions: ['ascending', 'descending', 'harmonic'],
        range: rangeKey as IntervalSettings['range'],
      })
      for (const question of generateMany(
        generateIntervalQuestion,
        settings,
        createSeededRandom(31),
        1000,
      )) {
        for (const midi of midisOf(question)) {
          expect(midi).toBeGreaterThanOrEqual(range.low)
          expect(midi).toBeLessThanOrEqual(range.high)
        }
      }
    })
  }

  test('広い音域では端の C2・C6 も鳴らす音に含まれうる', () => {
    const settings = settingsWith({ intervals: ['m2', 'M2'], range: 'wide' })
    const all = generateMany(
      generateIntervalQuestion,
      settings,
      createSeededRandom(77),
      3000,
    ).flatMap(midisOf)
    expect(all).toContain(C2)
    expect(all).toContain(C6)
  })

  test('狭い音域（C4〜C5）の完全 8 度は C4 と C5 の 1 通りだけ', () => {
    const settings = settingsWith({ intervals: ['P8', 'M2'], range: 'narrow' })
    const octaves = generateMany(
      generateIntervalQuestion,
      settings,
      createSeededRandom(3),
      500,
    ).filter((q) => q.questionKey === 'P8')
    expect(octaves.length).toBeGreaterThan(0)
    for (const question of octaves) {
      expect([...midisOf(question)].sort((a, b) => a - b)).toEqual([C4, C5])
    }
  })

  test('同じ問題（種類と音の高さが同じ）は 2 問続けて出さない', () => {
    // 候補が少なく，対策が無ければ連続しやすい設定にする
    const settings = settingsWith({ intervals: ['P8', 'M7'], range: 'narrow' })
    const questions = generateMany(generateIntervalQuestion, settings, createSeededRandom(8), 2000)
    for (let i = 1; i < questions.length; i++) {
      const prev = questions[i - 1]
      const curr = questions[i]
      const isSame =
        prev.questionKey === curr.questionKey &&
        JSON.stringify(midisOf(prev).sort()) === JSON.stringify(midisOf(curr).sort())
      expect(isSame).toBe(false)
    }
  })

  test('直前と同じ音程でも，高さが違えば続けて出す', () => {
    const settings = settingsWith({ intervals: ['M2', 'M3'], range: 'narrow' })
    const previous = buildPrevious('M2', C4)
    const questions = Array.from({ length: 50 }, (_, seed) =>
      generateIntervalQuestion(settings, createSeededRandom(seed), previous),
    )
    const sameKey = questions.filter((question) => question.questionKey === 'M2')
    expect(sameKey.length).toBeGreaterThan(0)
    for (const question of sameKey) {
      expect(Math.min(...midisOf(question))).not.toBe(C4)
    }
  })

  test('直前と同じ高さでも，音程が違えば続けて出す', () => {
    const settings = settingsWith({ intervals: ['M2', 'M3'], range: 'narrow' })
    const previous = buildPrevious('M2', C4)
    const questions = Array.from({ length: 200 }, (_, seed) =>
      generateIntervalQuestion(settings, createSeededRandom(seed), previous),
    )
    const sameLowerMidi = questions.filter(
      (question) => question.questionKey === 'M3' && Math.min(...midisOf(question)) === C4,
    )
    expect(sameLowerMidi.length).toBeGreaterThan(0)
  })

  test('狭い音域の完全 8 度を出した直後は，完全 8 度以外を出す', () => {
    const settings = settingsWith({ intervals: ['P8', 'M2'], range: 'narrow' })
    const previous = buildPrevious('P8', C4)
    for (let seed = 0; seed < 50; seed++) {
      const question = generateIntervalQuestion(settings, createSeededRandom(seed), previous)
      expect(question.questionKey).toBe('M2')
    }
  })

  test('上行では 1 音目が低い音，下行では 1 音目が高い音になる', () => {
    const ascending = generateMany(
      generateIntervalQuestion,
      settingsWith({ directions: ['ascending'] }),
      createSeededRandom(4),
      100,
    )
    for (const question of ascending) {
      expect(question.notes[1].midi).toBeGreaterThan(question.notes[0].midi)
      expect(question.detail).toMatchObject({
        direction: 'ascending',
        firstMidi: question.notes[0].midi,
      })
    }
    const descending = generateMany(
      generateIntervalQuestion,
      settingsWith({ directions: ['descending'] }),
      createSeededRandom(4),
      100,
    )
    for (const question of descending) {
      expect(question.notes[1].midi).toBeLessThan(question.notes[0].midi)
      expect(question.detail).toMatchObject({
        direction: 'descending',
        firstMidi: question.notes[0].midi,
      })
    }
  })

  test('同時では 2 音を 1.5 秒同時に鳴らす', () => {
    const question = generateIntervalQuestion(
      settingsWith({ directions: ['harmonic'] }),
      createSeededRandom(9),
      null,
    )
    expect(question.detail.direction).toBe('harmonic')
    for (const note of question.notes) {
      expect(note).toMatchObject({ startSec: 0, durationSec: 1.5 })
    }
  })

  test('鳴らし方を複数選んだ場合は，問題ごとにその中から選ぶ', () => {
    const settings = settingsWith({ directions: ['descending', 'harmonic'] })
    const seen = new Set(
      generateMany(generateIntervalQuestion, settings, createSeededRandom(12), 200).map(
        (q) => q.detail.direction,
      ),
    )
    expect(seen).toEqual(new Set(['descending', 'harmonic']))
  })

  test('問題の補足から同じ問題の音を作り直せる（再出題・選択肢タップ用）', () => {
    const settings = settingsWith({
      intervals: INTERVAL_KEYS,
      directions: ['ascending', 'descending', 'harmonic'],
      range: 'wide',
    })
    for (const question of generateMany(
      generateIntervalQuestion,
      settings,
      createSeededRandom(21),
      200,
    )) {
      expect(
        buildIntervalNotes(
          question.detail.firstMidi,
          question.questionKey,
          question.detail.direction,
        ),
      ).toEqual(question.notes)
    }
  })

  test('同じ種の乱数からは同じ問題の並びになる', () => {
    const a = generateMany(
      generateIntervalQuestion,
      DEFAULT_INTERVAL_SETTINGS,
      createSeededRandom(100),
      20,
    )
    const b = generateMany(
      generateIntervalQuestion,
      DEFAULT_INTERVAL_SETTINGS,
      createSeededRandom(100),
      20,
    )
    expect(a).toEqual(b)
  })

  test('出題する音程・鳴らし方が空なら例外になる', () => {
    const random = createSeededRandom(1)
    expect(() => generateIntervalQuestion(settingsWith({ intervals: [] }), random, null)).toThrow()
    expect(() => generateIntervalQuestion(settingsWith({ directions: [] }), random, null)).toThrow()
  })
})

function buildPrevious(questionKey: IntervalKey, lowMidi: number): IntervalQuestion {
  return {
    training: 'interval',
    questionKey,
    notes: buildIntervalNotes(lowMidi, questionKey, 'ascending'),
    detail: { firstMidi: lowMidi, direction: 'ascending' },
  }
}
