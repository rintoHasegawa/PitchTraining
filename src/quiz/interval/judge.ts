// 音程の正誤判定（SPEC_02「正誤と記録」）

import type { IntervalKey } from '../music/interval.ts'
import type { IntervalQuestion } from './generate.ts'

/** 回答した音程が問題の音程と一致すれば正解 */
export function judgeIntervalAnswer(question: IntervalQuestion, answerKey: IntervalKey): boolean {
  return question.questionKey === answerKey
}
