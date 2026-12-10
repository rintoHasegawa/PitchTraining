import { describe, expect, test } from 'vitest'
import { buildChordNotes } from './generate.ts'
import type { ChordQuestion } from './generate.ts'
import { judgeChordAnswer } from './judge.ts'

function makeQuestion(rootMidi: number, questionKey: ChordQuestion['questionKey']): ChordQuestion {
  return {
    training: 'chord',
    questionKey,
    notes: buildChordNotes(rootMidi, questionKey, 0, 'harmonic'),
    detail: { rootMidi, inversion: 0, direction: 'harmonic' },
  }
}

describe('judgeChordAnswer', () => {
  test('問題の和音の種類と同じキーを答えたら正解', () => {
    expect(judgeChordAnswer(makeQuestion(60, 'm7'), 'm7')).toBe(true)
  })

  test('問題の和音の種類と違うキーを答えたら不正解', () => {
    expect(judgeChordAnswer(makeQuestion(60, 'm7'), '7')).toBe(false)
  })

  test('根音の音名は問わない（どの根音でも種類が合えば正解）', () => {
    for (const root of [48, 55, 61, 71]) {
      expect(judgeChordAnswer(makeQuestion(root, 'dim'), 'dim')).toBe(true)
    }
  })
})
