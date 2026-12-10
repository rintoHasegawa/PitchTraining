import { describe, expect, test } from 'vitest'
import type { AnswerRecord, Training } from '../record.ts'
import {
  MIN_ANSWERS_FOR_RATE,
  calculateQuestionKeyStats,
  listWeakQuestionKeys,
} from './questionKey.ts'

let clock = new Date(2026, 11, 10, 8, 0).getTime()

function answer(
  questionKey: string,
  answerKey: string,
  training: Training = 'interval',
): AnswerRecord {
  clock += 1000
  return {
    answeredAt: clock,
    sessionId: 's1',
    training,
    questionKey,
    answerKey,
    correct: questionKey === answerKey,
    detail: {},
  }
}

/** questionKey について，正解 correct 回・不正解（wrongKey と回答）wrong 回の記録を作る */
function answers(
  questionKey: string,
  correct: number,
  wrong: number,
  wrongKey = 'X',
): AnswerRecord[] {
  return [
    ...Array.from({ length: correct }, () => answer(questionKey, questionKey)),
    ...Array.from({ length: wrong }, () => answer(questionKey, wrongKey)),
  ]
}

function byKey(records: readonly AnswerRecord[], key: string) {
  return calculateQuestionKeyStats(records).find((stats) => stats.questionKey === key)
}

describe('MIN_ANSWERS_FOR_RATE', () => {
  test('苦手の対象にする最小の回答数は 5', () => {
    expect(MIN_ANSWERS_FOR_RATE).toBe(5)
  })
})

describe('calculateQuestionKeyStats', () => {
  test('正解のキーごとに回答数・正解数・正答率を計算する', () => {
    const records = [...answers('P5', 3, 2, 'P4'), ...answers('M3', 5, 1, 'm3')]
    expect(byKey(records, 'P5')).toMatchObject({ answeredCount: 5, correctCount: 3, rate: 0.6 })
    expect(byKey(records, 'M3')).toMatchObject({ answeredCount: 6, correctCount: 5, rate: 5 / 6 })
  })

  test('回答数 4 回（5 回未満）のキーは正答率が null', () => {
    expect(byKey(answers('P5', 2, 2), 'P5')).toMatchObject({
      answeredCount: 4,
      correctCount: 2,
      rate: null,
    })
  })

  test('回答数 5 回ちょうどのキーは正答率を出す', () => {
    expect(byKey(answers('P5', 1, 4), 'P5')?.rate).toBe(0.2)
  })

  test('正答率の低い順に並べる', () => {
    const records = [
      ...answers('P5', 4, 1), // 0.8
      ...answers('m6', 1, 4), // 0.2
      ...answers('M3', 3, 2), // 0.6
    ]
    expect(calculateQuestionKeyStats(records).map((s) => s.questionKey)).toEqual(['m6', 'M3', 'P5'])
  })

  test('回答数 5 回未満（正答率 null）のキーは末尾に置く', () => {
    const records = [
      ...answers('P4', 0, 3), // 回答数 3: null（正答率 0 でも苦手の先頭にしない）
      ...answers('P5', 5, 0), // 1.0
      ...answers('m6', 2, 3), // 0.4
    ]
    const keys = calculateQuestionKeyStats(records).map((s) => s.questionKey)
    expect(keys).toEqual(['m6', 'P5', 'P4'])
  })

  test('同じ正答率なら回答数の多い順', () => {
    const records = [...answers('P5', 1, 4), ...answers('M3', 2, 8)] // どちらも 0.2
    expect(calculateQuestionKeyStats(records).map((s) => s.questionKey)).toEqual(['M3', 'P5'])
  })

  test('正答率も回答数も同じなら正解のキーの文字列順', () => {
    const records = [...answers('P5', 2, 3), ...answers('M3', 2, 3), ...answers('m6', 2, 3)]
    const keys = calculateQuestionKeyStats(records).map((s) => s.questionKey)
    expect(keys).toEqual([...keys].sort())
    expect(keys).toEqual(['M3', 'P5', 'm6'])
  })

  test('回答の無いキーは含めない', () => {
    expect(calculateQuestionKeyStats(answers('P5', 5, 0)).map((s) => s.questionKey)).toEqual(['P5'])
  })

  test('記録が無ければ空の配列', () => {
    expect(calculateQuestionKeyStats([])).toEqual([])
  })

  test('入力の配列を書き換えない', () => {
    const records = [...answers('P5', 5, 0), ...answers('m6', 0, 5)]
    const copy = [...records]
    calculateQuestionKeyStats(records)
    expect(records).toEqual(copy)
  })
})

describe('混同した相手（confusedWith）', () => {
  test('不正解のときの回答キーで最も多いものを返す', () => {
    const records = [
      answer('m6', 'M6'),
      answer('m6', 'P5'),
      answer('m6', 'M6'),
      answer('m6', 'm6'),
      answer('m6', 'M6'),
    ]
    expect(byKey(records, 'm6')?.confusedWith).toBe('M6')
  })

  test('正解した回答は混同の相手に数えない', () => {
    const records = [answer('m6', 'm6'), answer('m6', 'm6'), answer('m6', 'm6'), answer('m6', 'P5')]
    expect(byKey(records, 'm6')?.confusedWith).toBe('P5')
  })

  test('不正解が無ければ null', () => {
    expect(byKey(answers('P5', 6, 0), 'P5')?.confusedWith).toBeNull()
  })

  test('回答数 5 回未満のキーでも混同した相手は出す', () => {
    expect(byKey([answer('P5', 'P4')], 'P5')).toMatchObject({ rate: null, confusedWith: 'P4' })
  })

  test('最多が同数のときは先に回答したキーを選ぶ', () => {
    const records = [answer('m6', 'P5'), answer('m6', 'M6'), answer('m6', 'M6'), answer('m6', 'P5')]
    expect(byKey(records, 'm6')?.confusedWith).toBe('P5')
  })

  test('メロディは対象外で null', () => {
    const records = [
      answer('len4', 'C4,D4,E4,G4', 'melody'),
      answer('len4', 'C4,D4,E4,G4', 'melody'),
      answer('len4', 'C4,E4,E4,G4', 'melody'),
    ]
    expect(byKey(records, 'len4')).toMatchObject({
      answeredCount: 3,
      correctCount: 0,
      confusedWith: null,
    })
  })

  test.each(['note', 'chord'] as const)('%s の練習でも混同した相手を出す', (training) => {
    const records = [
      answer('min', 'maj', training),
      answer('min', 'maj', training),
      answer('min', 'dim', training),
    ]
    expect(byKey(records, 'min')?.confusedWith).toBe('maj')
  })
})

describe('listWeakQuestionKeys', () => {
  test('回答数 5 回未満のキーは苦手な問題に入らない', () => {
    const records = [...answers('P4', 0, 4), ...answers('P5', 4, 1)]
    expect(listWeakQuestionKeys(records).map((s) => s.questionKey)).toEqual(['P5'])
  })

  test('回答数 5 回以上のキーを正答率の低い順に返す', () => {
    const records = [
      ...answers('P5', 5, 0),
      ...answers('m6', 1, 4),
      ...answers('M3', 3, 2),
      ...answers('m2', 0, 1),
    ]
    expect(listWeakQuestionKeys(records).map((s) => [s.questionKey, s.rate])).toEqual([
      ['m6', 0.2],
      ['M3', 0.6],
      ['P5', 1],
    ])
  })

  test('対象のキーが無ければ空の配列', () => {
    expect(listWeakQuestionKeys(answers('P5', 2, 2))).toEqual([])
  })
})
