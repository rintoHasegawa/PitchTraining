// 単音の音名当ての正誤判定（SPEC_02「正誤と記録」・「単音の音名当て」）

import type { PitchClass } from '../music/note.ts'
import type { NoteQuestion } from './generate.ts'

/** 回答した音名が問題の音名と一致すれば正解（オクターブの違いは問わない） */
export function judgeNoteAnswer(question: NoteQuestion, answerKey: PitchClass): boolean {
  return question.questionKey === answerKey
}
