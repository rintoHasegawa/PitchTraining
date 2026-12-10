import { describe, expect, test } from 'vitest'
import type { AnswerRecord } from '../record.ts'
import { calculateSessionResult } from './session.ts'

function at(minute: number): number {
  return new Date(2026, 11, 10, 8, minute).getTime()
}

function record(overrides: Partial<AnswerRecord> = {}): AnswerRecord {
  return {
    answeredAt: at(0),
    sessionId: 's1',
    training: 'interval',
    questionKey: 'P5',
    answerKey: 'P5',
    correct: true,
    detail: {},
    ...overrides,
  }
}

describe('calculateSessionResult', () => {
  test('指定した練習の回答数・正答数・正答率を返す', () => {
    const records = [
      record({ answeredAt: at(1) }),
      record({ answeredAt: at(2), correct: false, questionKey: 'M6', answerKey: 'm6' }),
      record({ answeredAt: at(3) }),
      record({ answeredAt: at(4) }),
    ]
    const result = calculateSessionResult(records, 's1')
    expect(result.sessionId).toBe('s1')
    expect(result.accuracy).toEqual({ answeredCount: 4, correctCount: 3, rate: 0.75 })
  })

  test('別の練習（sessionId が違う）の回答は含めない', () => {
    const records = [
      record({ sessionId: 's1', answeredAt: at(1) }),
      record({ sessionId: 's2', answeredAt: at(2), correct: false, answerKey: 'P4' }),
      record({ sessionId: 's2', answeredAt: at(3) }),
    ]
    const result = calculateSessionResult(records, 's1')
    expect(result.accuracy).toEqual({ answeredCount: 1, correctCount: 1, rate: 1 })
    expect(result.mistakes).toEqual([])
  })

  test('間違えた問題だけを，回答した順に返す', () => {
    const first = record({ answeredAt: at(1), correct: false, questionKey: 'M6', answerKey: 'm6' })
    const second = record({ answeredAt: at(5), correct: false, questionKey: 'm3', answerKey: 'M3' })
    const correct = record({ answeredAt: at(3) })
    // 入力の並びが回答順と違っても，回答した順に並ぶ
    const result = calculateSessionResult([second, correct, first], 's1')
    expect(result.mistakes).toEqual([first, second])
  })

  test('間違えた問題には正解のキーと回答したキーが残る（「長 6 度 → 短 6 度と回答」の表示に使う）', () => {
    const result = calculateSessionResult(
      [record({ correct: false, questionKey: 'M6', answerKey: 'm6' })],
      's1',
    )
    expect(result.mistakes[0]).toMatchObject({ questionKey: 'M6', answerKey: 'm6' })
  })

  test('全問正解なら間違えた問題は空', () => {
    const result = calculateSessionResult(
      [record({ answeredAt: at(1) }), record({ answeredAt: at(2) })],
      's1',
    )
    expect(result.mistakes).toEqual([])
    expect(result.accuracy.rate).toBe(1)
  })

  test('該当する回答が無ければ回答数 0・正答率 null・間違いなし', () => {
    const result = calculateSessionResult([record({ sessionId: 'other' })], 's1')
    expect(result).toEqual({
      sessionId: 's1',
      accuracy: { answeredCount: 0, correctCount: 0, rate: null },
      mistakes: [],
    })
  })

  test('入力の配列を書き換えない', () => {
    const records = [
      record({ answeredAt: at(5), correct: false, answerKey: 'P4' }),
      record({ answeredAt: at(1) }),
    ]
    const copy = [...records]
    calculateSessionResult(records, 's1')
    expect(records).toEqual(copy)
    expect(records[0]).toBe(copy[0])
  })
})
