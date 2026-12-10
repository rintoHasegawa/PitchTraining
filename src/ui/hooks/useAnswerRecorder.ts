import { useState } from 'react'

import type { AnswerRecord, Training } from '../../quiz/record.ts'
import { addAnswer } from '../../storage/answers.ts'
import type { AnsweredResult } from '../screens/practice/practiceDefinition.ts'

export type AnswerRecorder = {
  /** この練習の回答（回答した順．保存に失敗したものも含む．結果画面の集計に使う） */
  readonly records: readonly AnswerRecord[]
  /** 1 件でも保存に失敗したか */
  readonly hasSaveError: boolean
  /** 練習画面の onAnswered に渡す */
  readonly record: (result: AnsweredResult) => void
}

/**
 * 練習 1 回分の回答を，日時と sessionId を付けて保存する（SPEC_03「回答記録」）．
 * 保存に失敗しても練習は止めず，失敗したことだけを返す（error-handling「画面での扱い」）
 */
export function useAnswerRecorder(training: Training, sessionId: string): AnswerRecorder {
  const [records, setRecords] = useState<readonly AnswerRecord[]>([])
  const [hasSaveError, setHasSaveError] = useState(false)

  function record(result: AnsweredResult) {
    const answer: AnswerRecord = {
      answeredAt: Date.now(),
      sessionId,
      training,
      questionKey: result.questionKey,
      answerKey: result.answerKey,
      correct: result.correct,
      detail: result.detail,
    }
    setRecords((current) => [...current, answer])
    addAnswer(answer).catch((error: unknown) => {
      console.error('回答記録を保存できませんでした', error)
      setHasSaveError(true)
    })
  }

  return { records, hasSaveError, record }
}
