// 回答記録のテストデータを作る（複数のテストファイルで共有する）
// 出題層のテストからも使うため，型以外を import しない（React・Dexie・DOM・他の層を持ち込まない）
import type { AnswerRecord } from '../quiz/record.ts'

/** 既定値の回答日時: 2026 年 12 月 10 日 12:00（端末の現地時刻） */
const DEFAULT_ANSWERED_AT = new Date(2026, 11, 10, 12, 0).getTime()

/** 音程の練習で完全 5 度に正解した記録を作る．変えたい項目だけを overrides で渡す */
export function makeAnswerRecord(overrides: Partial<AnswerRecord> = {}): AnswerRecord {
  return {
    answeredAt: DEFAULT_ANSWERED_AT,
    sessionId: 's1',
    training: 'interval',
    questionKey: 'P5',
    answerKey: 'P5',
    correct: true,
    detail: {},
    ...overrides,
  }
}
