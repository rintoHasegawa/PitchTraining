import { describe, expect, test } from 'vitest'
import type { AnswerRecord } from '../record.ts'
import { calculateAccuracy, filterByTraining, toAccuracy } from './accuracy.ts'

function record(overrides: Partial<AnswerRecord> = {}): AnswerRecord {
  return {
    answeredAt: new Date(2026, 11, 10, 12, 0).getTime(),
    sessionId: 's1',
    training: 'interval',
    questionKey: 'P5',
    answerKey: 'P5',
    correct: true,
    detail: {},
    ...overrides,
  }
}

describe('calculateAccuracy', () => {
  test('正答率は正解数 ÷ 回答数になる', () => {
    const records = [
      record({ correct: true }),
      record({ correct: true }),
      record({ correct: true }),
      record({ correct: false, answerKey: 'P4' }),
    ]
    expect(calculateAccuracy(records)).toEqual({ answeredCount: 4, correctCount: 3, rate: 0.75 })
  })

  test('回答が 0 件のときは回答数・正解数が 0 で正答率は null', () => {
    expect(calculateAccuracy([])).toEqual({ answeredCount: 0, correctCount: 0, rate: null })
  })

  test('全問正解なら正答率は 1', () => {
    expect(calculateAccuracy([record(), record()]).rate).toBe(1)
  })

  test('全問不正解なら正答率は 0（null ではない）', () => {
    expect(calculateAccuracy([record({ correct: false })]).rate).toBe(0)
  })
})

describe('toAccuracy', () => {
  test('回答数と正解数から正答率を作る', () => {
    expect(toAccuracy(5, 2)).toEqual({ answeredCount: 5, correctCount: 2, rate: 0.4 })
  })

  test('回答数 0 のときは正答率は null', () => {
    expect(toAccuracy(0, 0).rate).toBeNull()
  })

  test.each([
    [-1, 0],
    [3, 4],
    [3, -1],
    [2.5, 1],
    [3, 1.5],
    [Number.NaN, 0],
  ])('不正な組み合わせ（回答数 %s，正解数 %s）は例外になる', (answered, correct) => {
    expect(() => toAccuracy(answered, correct)).toThrow()
  })
})

describe('filterByTraining', () => {
  test('指定した練習の種類の記録だけを返す', () => {
    const interval = record({ training: 'interval' })
    const note = record({ training: 'note', questionKey: 'C', answerKey: 'C' })
    const chord = record({ training: 'chord', questionKey: 'maj', answerKey: 'maj' })
    const melody = record({ training: 'melody', questionKey: 'len4', answerKey: 'C4,D4,E4,F4' })
    const all = [interval, note, chord, melody, interval]
    expect(filterByTraining(all, 'interval')).toEqual([interval, interval])
    expect(filterByTraining(all, 'melody')).toEqual([melody])
  })

  test('該当する記録が無ければ空の配列を返す', () => {
    expect(filterByTraining([record({ training: 'interval' })], 'chord')).toEqual([])
  })

  test('入力の配列を書き換えない', () => {
    const all = [record({ training: 'interval' }), record({ training: 'note' })]
    const copy = [...all]
    filterByTraining(all, 'note')
    expect(all).toEqual(copy)
  })
})
