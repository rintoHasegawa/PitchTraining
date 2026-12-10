import { describe, expect, test } from 'vitest'
import { createSeededRandom } from '../music/random.ts'
import { generateMany } from '../../test/generateMany.ts'
import {
  buildMelodyNotes,
  formatMelodyAnswerKey,
  generateMelodyQuestion,
  hasTonicChord,
  initialMelodyInput,
  melodyPitchPool,
  melodyQuestionPool,
} from './generate.ts'
import type { MelodyQuestion } from './generate.ts'
import {
  DEFAULT_MELODY_SETTINGS,
  MELODY_LEAP_LIMITS,
  MELODY_LENGTHS,
  MELODY_RANGES,
  MELODY_SCALES,
} from './settings.ts'
import type { MelodySettings } from './settings.ts'

const WHITE_KEYS_C4_TO_C5 = [60, 62, 64, 65, 67, 69, 71, 72]

function settingsWith(overrides: Partial<MelodySettings>): MelodySettings {
  return { ...DEFAULT_MELODY_SETTINGS, ...overrides }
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

describe('melodyPitchPool', () => {
  test('初期設定（長音階・C・1 オクターブ）で使う音はハ長調の C4〜C5 の白鍵 8 音（低い順）', () => {
    expect(melodyPitchPool('major', 0, 'oneOctave')).toEqual(WHITE_KEYS_C4_TO_C5)
  })
})

describe('hasTonicChord', () => {
  test('ハ長調では主和音を鳴らさない', () => {
    expect(hasTonicChord('major', 0)).toBe(false)
  })

  test('ハ長調以外の長音階と，短音階では主和音を鳴らす', () => {
    expect(hasTonicChord('major', 7)).toBe(true)
    expect(hasTonicChord('minor', 0)).toBe(true)
    expect(hasTonicChord('minor', 9)).toBe(true)
  })

  test('半音階では主音に関わらず主和音を鳴らさない', () => {
    expect(hasTonicChord('chromatic', 0)).toBe(false)
    expect(hasTonicChord('chromatic', 7)).toBe(false)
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
    for (const question of generateMany(
      generateMelodyQuestion,
      settings,
      createSeededRandom(length),
      50,
    )) {
      expect(question.questionKey).toBe(`len${length}`)
      expect(question.detail.midis).toHaveLength(length)
      expect(question.notes).toHaveLength(length)
    }
  })

  test('鳴らす音はすべて C4〜C5 の白鍵 8 音のどれか', () => {
    const settings = settingsWith({ length: 8, leapLimit: 'octave' })
    for (const question of generateMany(
      generateMelodyQuestion,
      settings,
      createSeededRandom(3),
      500,
    )) {
      for (const midi of question.detail.midis) {
        expect(WHITE_KEYS_C4_TO_C5).toContain(midi)
      }
    }
  })

  test('1 音目は 8 音のどれもが選ばれうる（端の C4・C5 を含む）', () => {
    const settings = settingsWith({ leapLimit: 'third' })
    const firsts = new Set(
      generateMany(generateMelodyQuestion, settings, createSeededRandom(4), 1000).map(
        (q) => q.detail.midis[0],
      ),
    )
    expect(firsts).toEqual(new Set(WHITE_KEYS_C4_TO_C5))
  })

  for (const [leapLimit, maxSteps] of Object.entries(LEAP_LIMIT_STEPS)) {
    test(`跳躍の上限「${leapLimit}」では隣り合う音が白鍵で ${maxSteps} 段以内で，${maxSteps} 段ちょうども出る`, () => {
      const settings = settingsWith({
        length: 8,
        leapLimit: leapLimit as MelodySettings['leapLimit'],
      })
      const steps = allSteps(
        generateMany(generateMelodyQuestion, settings, createSeededRandom(5), 2000),
      )
      expect(Math.max(...steps)).toBe(maxSteps)
    })
  }

  test('跳躍の上限は半音の数でなく白鍵の段数で数える（3 度までで E4→G4 の短 3 度・C4→E4 の長 3 度が出る）', () => {
    const settings = settingsWith({ length: 8, leapLimit: 'third' })
    const pairs = new Set(
      generateMany(generateMelodyQuestion, settings, createSeededRandom(6), 2000).flatMap((q) =>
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
    expect(
      allSteps(generateMany(generateMelodyQuestion, settings, createSeededRandom(7), 200)),
    ).toContain(0)
  })

  test.each(['slow', 'normal', 'fast'] as const)(
    '速さ「%s」に沿って，すべての音を同じ長さで順に鳴らす',
    (tempo) => {
      const settings = settingsWith({ length: 5, tempo })
      for (const question of generateMany(
        generateMelodyQuestion,
        settings,
        createSeededRandom(8),
        20,
      )) {
        expect(question.detail.tempo).toBe(tempo)
        expect(question.notes).toEqual(buildMelodyNotes(question.detail.midis, tempo))
      }
    },
  )

  test.each([
    ['表示する', true],
    ['表示しない', false],
  ] as const)('最初の音を%s設定を問題の補足に持つ', (_label, isFirstNoteShown) => {
    const question = generateMelodyQuestion(
      settingsWith({ isFirstNoteShown }),
      createSeededRandom(9),
      null,
    )
    expect(question.detail.isFirstNoteShown).toBe(isFirstNoteShown)
  })

  test('同じ問題（音の並びが同じ）は 2 問続けて出さない', () => {
    const settings = settingsWith({ length: 3, leapLimit: 'third' })
    const questions = generateMany(generateMelodyQuestion, settings, createSeededRandom(10), 3000)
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
    const a = generateMany(
      generateMelodyQuestion,
      DEFAULT_MELODY_SETTINGS,
      createSeededRandom(100),
      20,
    )
    const b = generateMany(
      generateMelodyQuestion,
      DEFAULT_MELODY_SETTINGS,
      createSeededRandom(100),
      20,
    )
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

// ここから下は「音階」「調」「音域」の設定（SPEC_02「メロディの聴き取り」）

/** 主音 C の 1 オクターブ分の音（主音からの半音数）．仕様の「全全半全全全半」「全半全全半全全」から書き起こす */
const SPEC_DEGREES = {
  major: [0, 2, 4, 5, 7, 9, 11],
  minor: [0, 2, 3, 5, 7, 8, 10],
  chromatic: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
} as const

/** 仕様どおりの音のプール（1 オクターブは 4 オクターブ目の主音から，2 オクターブは 3 オクターブ目の主音から，上端は 5 オクターブ目の主音） */
function expectedPool(
  scale: MelodySettings['scale'],
  tonicPc: number,
  range: MelodySettings['range'],
): number[] {
  const top = 72 + tonicPc
  const octaves = range === 'oneOctave' ? 1 : 2
  const pool: number[] = []
  for (let o = octaves; o >= 1; o--) {
    for (const d of SPEC_DEGREES[scale]) pool.push(top - o * 12 + d)
  }
  return [...pool, top]
}

/** 跳躍の上限（長音階・短音階は音階上の段数，半音階は半音数） */
const SPEC_LEAP_LIMITS = {
  major: { third: 2, fifth: 4, octave: 7 },
  minor: { third: 2, fifth: 4, octave: 7 },
  chromatic: { third: 4, fifth: 7, octave: 12 },
} as const

describe('melodyPitchPool（音階・調・音域）', () => {
  test.each([
    ['major', 'oneOctave', 8],
    ['major', 'twoOctaves', 15],
    ['minor', 'oneOctave', 8],
    ['minor', 'twoOctaves', 15],
    ['chromatic', 'oneOctave', 13],
    ['chromatic', 'twoOctaves', 25],
  ] as const)('%s・%s では，主音 C で %i 音を低い順に使う', (scale, range, count) => {
    const pool = melodyPitchPool(scale, 0, range)
    expect(pool).toHaveLength(count)
    expect(pool).toEqual(expectedPool(scale, 0, range))
  })

  test('ハ長調の 2 オクターブは C3〜C5 の白鍵', () => {
    expect(melodyPitchPool('major', 0, 'twoOctaves')).toEqual([
      48, 50, 52, 53, 55, 57, 59, 60, 62, 64, 65, 67, 69, 71, 72,
    ])
  })

  test('ハ短調（自然短音階）の 1 オクターブは C4・D4・E♭4・F4・G4・A♭4・B♭4・C5', () => {
    expect(melodyPitchPool('minor', 0, 'oneOctave')).toEqual([60, 62, 63, 65, 67, 68, 70, 72])
  })

  test('半音階の 1 オクターブは C4〜C5 の 13 音すべて', () => {
    expect(melodyPitchPool('chromatic', 0, 'oneOctave')).toEqual([
      60, 61, 62, 63, 64, 65, 66, 67, 68, 69, 70, 71, 72,
    ])
  })

  test('ト長調の 1 オクターブは G4〜G5', () => {
    expect(melodyPitchPool('major', 7, 'oneOctave')).toEqual([67, 69, 71, 72, 74, 76, 78, 79])
  })

  test('主音 B（11）の 2 オクターブ短音階は B3（59）〜B5（83）', () => {
    const pool = melodyPitchPool('minor', 11, 'twoOctaves')
    expect(pool[0]).toBe(59)
    expect(pool.at(-1)).toBe(83)
    expect(pool).toEqual(expectedPool('minor', 11, 'twoOctaves'))
  })

  test('主音 B（11）の 1 オクターブ長音階は B4（71）〜B5（83）', () => {
    const pool = melodyPitchPool('major', 11, 'oneOctave')
    expect(pool[0]).toBe(71)
    expect(pool.at(-1)).toBe(83)
  })

  test('すべての主音・音階・音域で，下端と上端は主音で，上端の主音を含む', () => {
    for (const scale of MELODY_SCALES) {
      for (const range of MELODY_RANGES) {
        for (let tonicPc = 0; tonicPc < 12; tonicPc++) {
          const pool = melodyPitchPool(scale, tonicPc, range)
          expect(pool).toEqual(expectedPool(scale, tonicPc, range))
          expect(pool.at(-1)).toBe(72 + tonicPc)
          expect(pool[0]).toBe(range === 'oneOctave' ? 60 + tonicPc : 48 + tonicPc)
        }
      }
    }
  })

  test.each([-1, 12, 1.5, Number.NaN])('主音の番号が不正（%s）なら例外を投げる', (tonicPc) => {
    expect(() => melodyPitchPool('major', tonicPc, 'oneOctave')).toThrow()
  })
})

describe('generateMelodyQuestion（音階・調・音域）', () => {
  const combinations = MELODY_SCALES.flatMap((scale) =>
    MELODY_RANGES.flatMap((range) =>
      (['fixed', 'random'] as const).map((keyMode) => [scale, range, keyMode] as const),
    ),
  )

  test.each(combinations)(
    '%s・%s・調 %s では，鳴らすメロディの音がすべてその問題の主音のプール内に収まる',
    (scale, range, keyMode) => {
      const settings = settingsWith({ length: 8, leapLimit: 'octave', scale, range, keyMode })
      for (const question of generateMany(
        generateMelodyQuestion,
        settings,
        createSeededRandom(21),
        300,
      )) {
        const pool = expectedPool(scale, question.detail.tonicPc, range)
        for (const midi of question.detail.midis) expect(pool).toContain(midi)
      }
    },
  )

  for (const scale of MELODY_SCALES) {
    for (const leapLimit of MELODY_LEAP_LIMITS) {
      const maxSteps = SPEC_LEAP_LIMITS[scale][leapLimit]
      test(`${scale}・跳躍の上限「${leapLimit}」では隣り合う音がプール上で ${maxSteps} 段以内で，${maxSteps} 段ちょうども出る`, () => {
        const settings = settingsWith({
          length: 8,
          leapLimit,
          scale,
          range: 'twoOctaves',
          keyMode: 'random',
        })
        const steps = generateMany(
          generateMelodyQuestion,
          settings,
          createSeededRandom(22),
          1000,
        ).flatMap((q) => {
          const pool = expectedPool(scale, q.detail.tonicPc, 'twoOctaves')
          return q.detail.midis
            .slice(1)
            .map((midi, i) => Math.abs(pool.indexOf(midi) - pool.indexOf(q.detail.midis[i])))
        })
        expect(Math.max(...steps)).toBe(maxSteps)
      })
    }
  }

  test('半音階の跳躍の上限は半音数で数える（3 度までで 4 半音は出て，5 半音は出ない）', () => {
    const settings = settingsWith({ length: 8, leapLimit: 'third', scale: 'chromatic' })
    const intervals = generateMany(
      generateMelodyQuestion,
      settings,
      createSeededRandom(23),
      1000,
    ).flatMap((q) => q.detail.midis.slice(1).map((midi, i) => Math.abs(midi - q.detail.midis[i])))
    expect(Math.max(...intervals)).toBe(4)
  })

  test.each(['major', 'minor', 'chromatic'] as const)(
    '調が「C のみ」なら，音階 %s で主音は常に C',
    (scale) => {
      const settings = settingsWith({ scale, keyMode: 'fixed' })
      for (const question of generateMany(
        generateMelodyQuestion,
        settings,
        createSeededRandom(24),
        100,
      )) {
        expect(question.detail.tonicPc).toBe(0)
      }
    },
  )

  test('半音階では調が「ランダム」でも主音は常に C', () => {
    const settings = settingsWith({ scale: 'chromatic', keyMode: 'random' })
    for (const question of generateMany(
      generateMelodyQuestion,
      settings,
      createSeededRandom(25),
      200,
    )) {
      expect(question.detail.tonicPc).toBe(0)
    }
  })

  test.each(['major', 'minor'] as const)(
    '音階 %s で調が「ランダム」なら，12 の主音すべてが出る',
    (scale) => {
      const settings = settingsWith({ scale, keyMode: 'random' })
      const tonics = new Set(
        generateMany(generateMelodyQuestion, settings, createSeededRandom(26), 500).map(
          (q) => q.detail.tonicPc,
        ),
      )
      expect(tonics).toEqual(new Set(Array.from({ length: 12 }, (_, pc) => pc)))
    },
  )

  test('問題の補足に音階・主音・音域を持つ', () => {
    const settings = settingsWith({ scale: 'minor', keyMode: 'fixed', range: 'twoOctaves' })
    const question = generateMelodyQuestion(settings, createSeededRandom(27), null)
    expect(question.detail.scale).toBe('minor')
    expect(question.detail.tonicPc).toBe(0)
    expect(question.detail.range).toBe('twoOctaves')
  })

  test('ハ長調では主和音を鳴らさず，メロディだけを 0 秒から鳴らす', () => {
    const settings = settingsWith({ length: 5, scale: 'major', keyMode: 'fixed' })
    for (const question of generateMany(
      generateMelodyQuestion,
      settings,
      createSeededRandom(28),
      50,
    )) {
      expect(question.notes).toEqual(buildMelodyNotes(question.detail.midis, 'normal'))
    }
  })

  test('半音階では主和音を鳴らさず，メロディだけを 0 秒から鳴らす', () => {
    const settings = settingsWith({ length: 5, scale: 'chromatic', keyMode: 'random' })
    for (const question of generateMany(
      generateMelodyQuestion,
      settings,
      createSeededRandom(29),
      50,
    )) {
      expect(question.notes).toEqual(buildMelodyNotes(question.detail.midis, 'normal'))
    }
  })

  /** 主和音（主音は 4 オクターブ目．0 秒から 1.0 秒）＋ 1.5 秒から始まるメロディ */
  function expectedNotesWithChord(question: MelodyQuestion, intervals: readonly number[]) {
    const chord = intervals.map((interval) => ({
      midi: 60 + question.detail.tonicPc + interval,
      startSec: 0,
      durationSec: 1.0,
    }))
    const melody = buildMelodyNotes(question.detail.midis, question.detail.tempo).map((note) => ({
      ...note,
      startSec: note.startSec + 1.5,
    }))
    return [...chord, ...melody]
  }

  function expectNotesClose(
    actual: MelodyQuestion['notes'],
    expected: ReturnType<typeof expectedNotesWithChord>,
  ) {
    expect(actual).toHaveLength(expected.length)
    actual.forEach((note, index) => {
      expect(note.midi).toBe(expected[index].midi)
      expect(note.startSec).toBeCloseTo(expected[index].startSec)
      expect(note.durationSec).toBeCloseTo(expected[index].durationSec)
    })
  }

  test('ハ長調以外の長音階では，メジャーの主和音を 1.0 秒鳴らし，メロディを 1.5 秒から鳴らす', () => {
    const settings = settingsWith({ length: 4, scale: 'major', keyMode: 'random' })
    const questions = generateMany(
      generateMelodyQuestion,
      settings,
      createSeededRandom(30),
      200,
    ).filter((q) => q.detail.tonicPc !== 0)
    expect(questions.length).toBeGreaterThan(0)
    for (const question of questions) {
      expectNotesClose(question.notes, expectedNotesWithChord(question, [0, 4, 7]))
    }
  })

  test('ランダムな調の長音階でも，主音が C の問題では主和音を鳴らさない', () => {
    const settings = settingsWith({ length: 4, scale: 'major', keyMode: 'random' })
    const questions = generateMany(
      generateMelodyQuestion,
      settings,
      createSeededRandom(31),
      300,
    ).filter((q) => q.detail.tonicPc === 0)
    expect(questions.length).toBeGreaterThan(0)
    for (const question of questions) {
      expect(question.notes).toEqual(buildMelodyNotes(question.detail.midis, 'normal'))
    }
  })

  test('短音階では，マイナーの主和音を 1.0 秒鳴らし，メロディを 1.5 秒から鳴らす', () => {
    const settings = settingsWith({ length: 4, scale: 'minor', keyMode: 'random', tempo: 'slow' })
    for (const question of generateMany(
      generateMelodyQuestion,
      settings,
      createSeededRandom(32),
      200,
    )) {
      expectNotesClose(question.notes, expectedNotesWithChord(question, [0, 3, 7]))
    }
  })

  test('ハ短調（C のみ・短音階）でも主和音（C4・E♭4・G4）を鳴らす', () => {
    const settings = settingsWith({ length: 3, scale: 'minor', keyMode: 'fixed' })
    const question = generateMelodyQuestion(settings, createSeededRandom(33), null)
    expect(question.notes.slice(0, 3).map((note) => note.midi)).toEqual([60, 63, 67])
    expectNotesClose(question.notes, expectedNotesWithChord(question, [0, 3, 7]))
  })

  test('主音 B の主和音は 4 オクターブ目の B4（71）から積む', () => {
    const settings = settingsWith({ length: 3, scale: 'major', keyMode: 'random' })
    const question = generateMany(
      generateMelodyQuestion,
      settings,
      createSeededRandom(34),
      300,
    ).find((q) => q.detail.tonicPc === 11)
    if (question === undefined) throw new Error('主音 B の問題が出ませんでした')
    expect(question.notes.slice(0, 3).map((note) => note.midi)).toEqual([71, 75, 78])
  })

  test('主和音のある問題でも，回答の正解（detail.midis）はメロディの音だけ', () => {
    const settings = settingsWith({ length: 5, scale: 'minor', keyMode: 'fixed' })
    const question = generateMelodyQuestion(settings, createSeededRandom(35), null)
    expect(question.detail.midis).toHaveLength(5)
    expect(question.notes).toHaveLength(8)
  })
})

describe('melodyQuestionPool', () => {
  test.each(
    MELODY_SCALES.flatMap((scale) => MELODY_RANGES.map((range) => [scale, range] as const)),
  )('問題の補足（%s・%s・主音）から出題に使った音を復元する', (scale, range) => {
    const settings = settingsWith({ scale, range, keyMode: 'random' })
    for (const question of generateMany(
      generateMelodyQuestion,
      settings,
      createSeededRandom(36),
      30,
    )) {
      expect(melodyQuestionPool(question)).toEqual(
        expectedPool(scale, question.detail.tonicPc, range),
      )
    }
  })
})
