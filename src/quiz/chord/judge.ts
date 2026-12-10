// 和音の種類の正誤判定（SPEC_02「正誤と記録」・「和音の種類」）

import type { ChordKey } from '../music/chord.ts'
import type { ChordQuestion } from './generate.ts'

/** 回答した和音の種類が問題の種類と一致すれば正解（根音の音名は問わない） */
export function judgeChordAnswer(question: ChordQuestion, answerKey: ChordKey): boolean {
  return question.questionKey === answerKey
}
