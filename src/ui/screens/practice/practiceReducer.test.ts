import { describe, expect, test } from 'vitest'
import { createPracticeState, practiceReducer } from './practiceReducer.ts'
import type { PracticeState } from './practiceReducer.ts'

type Question = { readonly id: string }
type Key = 'a' | 'b'

function start(): PracticeState<Question, Key> {
  return createPracticeState<Question, Key>({ id: 'q1' })
}

function answered(isCorrect: boolean): PracticeState<Question, Key> {
  return practiceReducer(start(), { type: 'answer', answerKey: 'a', isCorrect })
}

describe('createPracticeState', () => {
  test('1 問目・未回答・正答数 0・回答数 0 で始まる', () => {
    expect(start()).toEqual({
      question: { id: 'q1' },
      questionNumber: 1,
      answer: null,
      correctCount: 0,
      answeredCount: 0,
    })
  })
})

describe('practiceReducer の answer', () => {
  test('正解すると正答数と回答数が 1 ずつ増え，回答が記録される', () => {
    const state = answered(true)
    expect(state.correctCount).toBe(1)
    expect(state.answeredCount).toBe(1)
    expect(state.answer).toEqual({ answerKey: 'a', isCorrect: true })
  })

  test('不正解では回答数だけが増え，正答数は増えない', () => {
    const state = answered(false)
    expect(state.correctCount).toBe(0)
    expect(state.answeredCount).toBe(1)
    expect(state.answer).toEqual({ answerKey: 'a', isCorrect: false })
  })

  test('回答済みの問題への 2 回目の回答（聴き比べのタップ）は状態を変えない', () => {
    const first = answered(false)
    const second = practiceReducer(first, { type: 'answer', answerKey: 'b', isCorrect: true })
    expect(second).toEqual(first)
  })
})

describe('practiceReducer の next', () => {
  test('未回答のときの next は無視する（自動送りと「次へ」が重なっても 2 問進まない）', () => {
    const state = start()
    expect(practiceReducer(state, { type: 'next', question: { id: 'q2' } })).toEqual(state)
  })

  test('回答後の next で次の問題に進み，問題番号が 1 増えて回答が消える', () => {
    const next = practiceReducer(answered(true), { type: 'next', question: { id: 'q2' } })
    expect(next.question).toEqual({ id: 'q2' })
    expect(next.questionNumber).toBe(2)
    expect(next.answer).toBeNull()
  })

  test('次の問題に進んでも正答数と回答数は引き継がれる', () => {
    const next = practiceReducer(answered(true), { type: 'next', question: { id: 'q2' } })
    expect(next.correctCount).toBe(1)
    expect(next.answeredCount).toBe(1)
  })

  test('回答後に next を 2 回続けても 1 問しか進まない', () => {
    const once = practiceReducer(answered(true), { type: 'next', question: { id: 'q2' } })
    const twice = practiceReducer(once, { type: 'next', question: { id: 'q3' } })
    expect(twice.questionNumber).toBe(2)
    expect(twice.question).toEqual({ id: 'q2' })
  })

  test('複数問の正答数と回答数を合計する', () => {
    let state = start()
    const results = [true, false, true]
    results.forEach((isCorrect, index) => {
      state = practiceReducer(state, { type: 'answer', answerKey: 'a', isCorrect })
      state = practiceReducer(state, { type: 'next', question: { id: `q${index + 2}` } })
    })
    expect(state.correctCount).toBe(2)
    expect(state.answeredCount).toBe(3)
    expect(state.questionNumber).toBe(4)
  })
})
