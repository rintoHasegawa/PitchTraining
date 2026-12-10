import { describe, expect, test } from 'vitest'
import { createSeededRandom } from '../music/random.ts'
import type { Random } from '../music/random.ts'
import {
  MELODY_MIDIS,
  buildMelodyNotes,
  formatMelodyAnswerKey,
  generateMelodyQuestion,
  initialMelodyInput,
} from './generate.ts'
import type { MelodyQuestion } from './generate.ts'
import { DEFAULT_MELODY_SETTINGS, MELODY_LENGTHS } from './settings.ts'
import type { MelodySettings } from './settings.ts'

const WHITE_KEYS_C4_TO_C5 = [60, 62, 64, 65, 67, 69, 71, 72]

function settingsWith(overrides: Partial<MelodySettings>): MelodySettings {
  return { ...DEFAULT_MELODY_SETTINGS, ...overrides }
}

/** 直前の問題を渡しながら count 問続けて作る */
function generateMany(settings: MelodySettings, random: Random, count: number) {
  const questions: MelodyQuestion[] = []
  let previous: MelodyQuestion | null = null
  for (let i = 0; i < count; i++) {
    const question = generateMelodyQuestion(settings, random, previous)
    questions.push(question)
    previous = question
  }
  return questions
}

/** 白鍵の音階上で隣り合う 2 音の段数（同じ音 = 0） */
function stepsBetween(a: number, b: number): number {
  return Math.abs(WHITE_KEYS_C4_TO_C5.indexOf(a) - WHITE_KEYS_C4_TO_C5.indexOf(b))
}

function allSteps(questions: readonly MelodyQuestion[]): number[] {
  return questions.flatMap((q) =>
    q.detail.midis.slice(1).map((midi, i) => stepsBetween(q.detail.midis[i], midi)),
  )
}

const LEAP_LIMIT_STEPS = { third: 2, fifth: 4, octave: 7 } as const

describe('MELODY_MIDIS', () => {
  test('使う音はハ長調の C4〜C5 の白鍵 8 音（低い順）', () => {
    expect(MELODY_MIDIS).toEqual(WHITE_KEYS_C4_TO_C5)
  })
})

describe('buildMelodyNotes', () => {
  test.each([
    ['slow', 1.0],
    ['normal', 0.6],
    ['fast', 0.4],
  ] as const)('速さ「%s」ではすべての音を %s 秒ずつ順に鳴らす', (tempo, sec) => {
    const notes = buildMelodyNotes([60, 64, 67, 72], tempo)
    expect(notes.map((n) => n.midi)).toEqual([60, 64, 67, 72])
    notes.forEach((note, index) => {
      expect(note.startSec).toBeCloseTo(index * sec)
      expect(note.durationSec).toBeCloseTo(sec)
    })
  })
})

describe('generateMelodyQuestion', () => {
  test('練習の種類は melody', () => {
    expect(
      generateMelodyQuestion(DEFAULT_MELODY_SETTINGS, createSeededRandom(1), null).training,
    ).toBe('melody')
  })

  test.each(MELODY_LENGTHS)('音の数 %i では %i 音を鳴らし，正解のキーは len%i', (length) => {
    const settings = settingsWith({ length })
    for (const question of generateMany(settings, createSeededRandom(length), 50)) {
      expect(question.questionKey).toBe(`len${length}`)
      expect(question.detail.midis).toHaveLength(length)
      expect(question.notes).toHaveLength(length)
    }
  })

  test('鳴らす音はすべて C4〜C5 の白鍵 8 音のどれか', () => {
    const settings = settingsWith({ length: 8, leapLimit: 'octave' })
    for (const question of generateMany(settings, createSeededRandom(3), 500)) {
      for (const midi of question.detail.midis) {
        expect(WHITE_KEYS_C4_TO_C5).toContain(midi)
      }
    }
  })

  test('1 音目は 8 音のどれもが選ばれうる（端の C4・C5 を含む）', () => {
    const settings = settingsWith({ leapLimit: 'third' })
    const firsts = new Set(
      generateMany(settings, createSeededRandom(4), 1000).map((q) => q.detail.midis[0]),
    )
    expect(firsts).toEqual(new Set(WHITE_KEYS_C4_TO_C5))
  })

  for (const [leapLimit, maxSteps] of Object.entries(LEAP_LIMIT_STEPS)) {
    test(`跳躍の上限「${leapLimit}」では隣り合う音が白鍵で ${maxSteps} 段以内で，${maxSteps} 段ちょうども出る`, () => {
      const settings = settingsWith({
        length: 8,
        leapLimit: leapLimit as MelodySettings['leapLimit'],
      })
      const steps = allSteps(generateMany(settings, createSeededRandom(5), 2000))
      expect(Math.max(...steps)).toBe(maxSteps)
    })
  }

  test('跳躍の上限は半音の数でなく白鍵の段数で数える（3 度までで E4→G4 の短 3 度・C4→E4 の長 3 度が出る）', () => {
    const settings = settingsWith({ length: 8, leapLimit: 'third' })
    const pairs = new Set(
      generateMany(settings, createSeededRandom(6), 2000).flatMap((q) =>
        q.detail.midis.slice(1).map((midi, i) => `${q.detail.midis[i]}-${midi}`),
      ),
    )
    expect(pairs).toContain('64-67')
    expect(pairs).toContain('60-64')
    // 4 度（3 段）は出ない: C4→F4
    expect(pairs).not.toContain('60-65')
  })

  test('同じ音の連続も出題する', () => {
    const settings = settingsWith({ length: 8 })
    expect(allSteps(generateMany(settings, createSeededRandom(7), 200))).toContain(0)
  })

  test('速さに沿って，すべての音を同じ長さで順に鳴らす', () => {
    for (const tempo of ['slow', 'normal', 'fast'] as const) {
      const settings = settingsWith({ length: 5, tempo })
      for (const question of generateMany(settings, createSeededRandom(8), 20)) {
        expect(question.detail.tempo).toBe(tempo)
        expect(question.notes).toEqual(buildMelodyNotes(question.detail.midis, tempo))
      }
    }
  })

  test('最初の音の表示の設定を問題の補足に持つ', () => {
    for (const isFirstNoteShown of [true, false]) {
      const question = generateMelodyQuestion(
        settingsWith({ isFirstNoteShown }),
        createSeededRandom(9),
        null,
      )
      expect(question.detail.isFirstNoteShown).toBe(isFirstNoteShown)
    }
  })

  test('同じ問題（音の並びが同じ）は 2 問続けて出さない', () => {
    const settings = settingsWith({ length: 3, leapLimit: 'third' })
    const questions = generateMany(settings, createSeededRandom(10), 3000)
    for (let i = 1; i < questions.length; i++) {
      expect(questions[i].detail.midis).not.toEqual(questions[i - 1].detail.midis)
    }
  })

  test('直前と同じ並びを引いた場合も，別の並びを出す', () => {
    const settings = settingsWith({ length: 3 })
    const first = generateMelodyQuestion(settings, createSeededRandom(11), null)
    // 同じ種の乱数なら同じ並びを引くが，直前に渡すと別の並びになる
    const second = generateMelodyQuestion(settings, createSeededRandom(11), first)
    expect(second.detail.midis).not.toEqual(first.detail.midis)
  })

  test('同じ種の乱数からは同じ問題の並びになる', () => {
    const a = generateMany(DEFAULT_MELODY_SETTINGS, createSeededRandom(100), 20)
    const b = generateMany(DEFAULT_MELODY_SETTINGS, createSeededRandom(100), 20)
    expect(a).toEqual(b)
  })
})

describe('formatMelodyAnswerKey', () => {
  test('音の並びをオクターブ番号付きの音名をカンマでつないだ文字列にする', () => {
    expect(formatMelodyAnswerKey([60, 62, 64])).toBe('C4,D4,E4')
  })

  test('C5 は C5 と表記する', () => {
    expect(formatMelodyAnswerKey([71, 72])).toBe('B4,C5')
  })
})

describe('initialMelodyInput', () => {
  test('最初の音を表示する場合は 1 音目を入力済みとして扱う', () => {
    const question = generateMelodyQuestion(
      settingsWith({ isFirstNoteShown: true }),
      createSeededRandom(1),
      null,
    )
    expect(initialMelodyInput(question)).toEqual([question.detail.midis[0]])
  })

  test('最初の音を表示しない場合は何も入力されていない', () => {
    const question = generateMelodyQuestion(
      settingsWith({ isFirstNoteShown: false }),
      createSeededRandom(1),
      null,
    )
    expect(initialMelodyInput(question)).toEqual([])
  })
})
