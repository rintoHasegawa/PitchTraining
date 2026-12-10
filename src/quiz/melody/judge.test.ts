import { describe, expect, test } from 'vitest'
import { buildMelodyNotes } from './generate.ts'
import type { MelodyQuestion } from './generate.ts'
import { judgeMelodyAnswer } from './judge.ts'

function makeQuestion(midis: number[]): MelodyQuestion {
  return {
    training: 'melody',
    questionKey: `len${midis.length}` as MelodyQuestion['questionKey'],
    notes: buildMelodyNotes(midis, 'normal'),
    detail: {
      midis,
      tempo: 'normal',
      isFirstNoteShown: true,
      scale: 'major',
      tonicPc: 0,
      range: 'oneOctave',
    },
  }
}

describe('judgeMelodyAnswer', () => {
  test('すべての音が合っていれば正解で，位置ごとの正誤もすべて正しい', () => {
    expect(judgeMelodyAnswer(makeQuestion([60, 62, 64]), [60, 62, 64])).toEqual({
      isCorrect: true,
      positions: [true, true, true],
    })
  })

  test('1 つでも違えば不正解で，違う位置だけが誤りになる', () => {
    expect(judgeMelodyAnswer(makeQuestion([60, 62, 64, 65]), [60, 62, 67, 65])).toEqual({
      isCorrect: false,
      positions: [true, true, false, true],
    })
  })

  test('最後の 1 音だけ違っても不正解', () => {
    const result = judgeMelodyAnswer(makeQuestion([67, 67, 65]), [67, 67, 64])
    expect(result.isCorrect).toBe(false)
    expect(result.positions).toEqual([true, true, false])
  })

  test('音名が同じでもオクターブが違えば誤り（C4 と C5 を区別する）', () => {
    const result = judgeMelodyAnswer(makeQuestion([60, 62, 72]), [60, 62, 60])
    expect(result.isCorrect).toBe(false)
    expect(result.positions).toEqual([true, true, false])
  })

  test('8 音のメロディも全部一致で正解', () => {
    const midis = [60, 62, 64, 65, 67, 69, 71, 72]
    expect(judgeMelodyAnswer(makeQuestion(midis), midis).isCorrect).toBe(true)
  })

  test('回答の音の数が問題と違うと例外になる', () => {
    const question = makeQuestion([60, 62, 64])
    expect(() => judgeMelodyAnswer(question, [60, 62])).toThrow()
    expect(() => judgeMelodyAnswer(question, [60, 62, 64, 65])).toThrow()
  })
})
