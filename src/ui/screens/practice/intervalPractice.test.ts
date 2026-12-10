import { describe, expect, test } from 'vitest'
import { INTERVAL_SEMITONES } from '../../../quiz/music/interval.ts'
import { createSeededRandom } from '../../../quiz/music/random.ts'
import type { IntervalQuestion } from '../../../quiz/interval/generate.ts'
import { DEFAULT_INTERVAL_SETTINGS } from '../../../quiz/interval/settings.ts'
import type { IntervalSettings } from '../../../quiz/interval/settings.ts'
import { createIntervalPractice, formatIntervalNoteNames } from './intervalPractice.ts'

function settingsWith(overrides: Partial<IntervalSettings>): IntervalSettings {
  return { ...DEFAULT_INTERVAL_SETTINGS, ...overrides }
}

describe('createIntervalPractice の選択肢', () => {
  test('有効にした音程だけを選択肢にする', () => {
    const practice = createIntervalPractice(
      settingsWith({ intervals: ['m3', 'P5'] }),
      createSeededRandom(1),
      'solfege',
    )
    expect(practice.options).toEqual(['m3', 'P5'])
  })

  test('設定の並びに関わらず，間隔の狭い順に並べる', () => {
    const practice = createIntervalPractice(
      settingsWith({ intervals: ['P8', 'm2', 'P5', 'M3'] }),
      createSeededRandom(1),
      'solfege',
    )
    expect(practice.options).toEqual(['m2', 'M3', 'P5', 'P8'])
  })

  test('12 種類すべてを有効にしたときは短 2 度から完全 8 度まで狭い順に並ぶ', () => {
    const all = ['P8', 'M7', 'm7', 'M6', 'm6', 'P5', 'A4', 'P4', 'M3', 'm3', 'M2', 'm2'] as const
    const practice = createIntervalPractice(
      settingsWith({ intervals: all }),
      createSeededRandom(1),
      'solfege',
    )
    const semitones = practice.options.map((key) => INTERVAL_SEMITONES[key])
    expect(semitones).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12])
  })

  test('最小の 2 つだけを有効にしたときは 2 つの選択肢になる', () => {
    const practice = createIntervalPractice(
      settingsWith({ intervals: ['P8', 'm2'] }),
      createSeededRandom(1),
      'solfege',
    )
    expect(practice.options).toEqual(['m2', 'P8'])
  })
})

describe('createIntervalPractice の表示名', () => {
  const practice = createIntervalPractice(
    DEFAULT_INTERVAL_SETTINGS,
    createSeededRandom(1),
    'solfege',
  )

  test.each([
    ['m2', '短 2 度'],
    ['M2', '長 2 度'],
    ['m3', '短 3 度'],
    ['M3', '長 3 度'],
    ['P4', '完全 4 度'],
    ['A4', '増 4 度'],
    ['P5', '完全 5 度'],
    ['m6', '短 6 度'],
    ['M6', '長 6 度'],
    ['m7', '短 7 度'],
    ['M7', '長 7 度'],
    ['P8', '完全 8 度'],
  ] as const)('%s は「%s」と表示する', (key, label) => {
    expect(practice.optionLabel(key)).toBe(label)
  })
})

describe('createIntervalPractice の出題と判定', () => {
  test('出題は有効にした音程からだけ選ぶ', () => {
    const settings = settingsWith({ intervals: ['m3', 'P5'] })
    const practice = createIntervalPractice(settings, createSeededRandom(42), 'solfege')
    let previous: IntervalQuestion | null = null
    for (let i = 0; i < 100; i++) {
      const question: IntervalQuestion = practice.generate(previous)
      expect(['m3', 'P5']).toContain(question.questionKey)
      previous = question
    }
  })

  test('正解の音程を選ぶと正解，それ以外は不正解と判定する', () => {
    const practice = createIntervalPractice(
      settingsWith({ intervals: ['m3', 'P5'] }),
      createSeededRandom(7),
      'solfege',
    )
    const question = practice.generate(null)
    const wrong = question.questionKey === 'm3' ? 'P5' : 'm3'
    expect(practice.judge(question, question.questionKey)).toBe(true)
    expect(practice.judge(question, wrong)).toBe(false)
  })
})

describe('createIntervalPractice の聴き比べの音', () => {
  const practice = createIntervalPractice(
    DEFAULT_INTERVAL_SETTINGS,
    createSeededRandom(1),
    'solfege',
  )

  function question(firstMidi: number, direction: IntervalQuestion['detail']['direction']) {
    return {
      training: 'interval',
      questionKey: 'M3',
      notes: [],
      detail: { firstMidi, direction },
    } satisfies IntervalQuestion
  }

  test('上行の問題では，同じ 1 音目から選んだ音程だけ上の音を続けて鳴らす', () => {
    expect(practice.optionNotes(question(60, 'ascending'), 'P5')).toEqual([
      { midi: 60, startSec: 0, durationSec: 1.0 },
      { midi: 67, startSec: 1.0, durationSec: 1.0 },
    ])
  })

  test('下行の問題では，同じ 1 音目から選んだ音程だけ下の音を続けて鳴らす', () => {
    expect(practice.optionNotes(question(72, 'descending'), 'm3')).toEqual([
      { midi: 72, startSec: 0, durationSec: 1.0 },
      { midi: 69, startSec: 1.0, durationSec: 1.0 },
    ])
  })

  test('同時の問題では，同じ 1 音目と選んだ音程の音を同時に 1.5 秒鳴らす', () => {
    expect(practice.optionNotes(question(48, 'harmonic'), 'P8')).toEqual([
      { midi: 48, startSec: 0, durationSec: 1.5 },
      { midi: 60, startSec: 0, durationSec: 1.5 },
    ])
  })

  test('C2〜C6 の外に出る音程でも鳴らす（C6 から上行の完全 8 度は C7）', () => {
    const notes = practice.optionNotes(question(84, 'ascending'), 'P8')
    expect(notes.map((note) => note.midi)).toEqual([84, 96])
  })
})

describe('音程の音名の表示', () => {
  function question(
    notes: readonly number[],
    detail: IntervalQuestion['detail'],
  ): IntervalQuestion {
    return {
      training: 'interval',
      questionKey: 'P5',
      notes: notes.map((midi) => ({ midi, startSec: 0, durationSec: 1 })),
      detail,
    }
  }

  test('上行では鳴った順に矢印でつなぐ（ド → ソ）', () => {
    const q = question([60, 67], { firstMidi: 60, direction: 'ascending' })
    expect(formatIntervalNoteNames(q, 'solfege')).toBe('音名: ド → ソ')
  })

  test('下行では高い音から鳴った順に並べる（ソ → ド）', () => {
    const q = question([67, 60], { firstMidi: 67, direction: 'descending' })
    expect(formatIntervalNoteNames(q, 'solfege')).toBe('音名: ソ → ド')
  })

  test('同時では低い音から「・」でつなぐ．CDE 表記にも従う（F#・C#）', () => {
    const q = question([66, 73], { firstMidi: 66, direction: 'harmonic' })
    expect(formatIntervalNoteNames(q, 'letter')).toBe('音名: F#・C#')
  })

  test('設定で「表示する」なら回答後の補足に音名を出し，「表示しない」なら出さない', () => {
    const q = question([60, 64], { firstMidi: 60, direction: 'ascending' })
    const shown = createIntervalPractice(
      DEFAULT_INTERVAL_SETTINGS,
      createSeededRandom(1),
      'solfege',
    )
    expect(shown.answerNote?.(q)).toBe('音名: ド → ミ')
    const hidden = createIntervalPractice(
      settingsWith({ showNoteNames: false }),
      createSeededRandom(1),
      'solfege',
    )
    expect(hidden.answerNote?.(q) ?? null).toBeNull()
  })
})
