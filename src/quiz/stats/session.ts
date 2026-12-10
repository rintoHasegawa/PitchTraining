// 1 回の練習の結果（SPEC_01「結果画面」）

import type { AnswerRecord } from '../record.ts'
import { calculateAccuracy, type Accuracy } from './accuracy.ts'

export type SessionResult = {
  readonly sessionId: string
  readonly accuracy: Accuracy
  /** 間違えた問題（回答した順）．表示用の名前への変換は画面で行う */
  readonly mistakes: readonly AnswerRecord[]
}

/** records の中から sessionId の練習の回答だけを集計する */
export function calculateSessionResult(
  records: readonly AnswerRecord[],
  sessionId: string,
): SessionResult {
  const sessionRecords = records
    .filter((record) => record.sessionId === sessionId)
    .sort((a, b) => a.answeredAt - b.answeredAt)
  return {
    sessionId,
    accuracy: calculateAccuracy(sessionRecords),
    mistakes: sessionRecords.filter((record) => !record.correct),
  }
}
