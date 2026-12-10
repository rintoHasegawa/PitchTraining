import { describe, expect, test } from 'vitest'
import { createSeededRandom } from '../music/random.ts'
import { generateIntervalQuestion } from './generate.ts'
import { judgeIntervalAnswer } from './judge.ts'
import { DEFAULT_INTERVAL_SETTINGS } from './settings.ts'

function makeQuestion() {
  return generateIntervalQuestion(DEFAULT_INTERVAL_SETTINGS, createSeededRandom(1), null)
}

describe('judgeIntervalAnswer', () => {
  test('問題の音程と同じキーを答えたら正解', () => {
    const question = makeQuestion()
    expect(judgeIntervalAnswer(question, question.questionKey)).toBe(true)
  })

  test('問題の音程と違うキーを答えたら不正解', () => {
    const question = makeQuestion()
    const wrong = question.questionKey === 'P5' ? 'P4' : 'P5'
    expect(judgeIntervalAnswer(question, wrong)).toBe(false)
  })
})
