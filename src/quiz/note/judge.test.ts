import { describe, expect, test } from 'vitest'
import { buildNoteNotes } from './generate.ts'
import type { NoteQuestion } from './generate.ts'
import { judgeNoteAnswer } from './judge.ts'

function makeQuestion(midi: number, questionKey: NoteQuestion['questionKey']): NoteQuestion {
  return {
    training: 'note',
    questionKey,
    notes: buildNoteNotes(midi, true),
    detail: { midi, hasReference: true },
  }
}

describe('judgeNoteAnswer', () => {
  test('問題の音名と同じ音名を答えたら正解', () => {
    expect(judgeNoteAnswer(makeQuestion(64, 'E'), 'E')).toBe(true)
  })

  test('問題の音名と違う音名を答えたら不正解', () => {
    expect(judgeNoteAnswer(makeQuestion(64, 'E'), 'F')).toBe(false)
  })

  test('オクターブの違いは問わない（C2 の問題に「C」で正解）', () => {
    expect(judgeNoteAnswer(makeQuestion(36, 'C'), 'C')).toBe(true)
  })

  test('シャープの音名も区別して判定する', () => {
    expect(judgeNoteAnswer(makeQuestion(66, 'F#'), 'F#')).toBe(true)
    expect(judgeNoteAnswer(makeQuestion(66, 'F#'), 'F')).toBe(false)
  })
})
