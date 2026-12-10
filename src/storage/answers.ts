// 回答記録の読み書き（SPEC_03「回答記録」）

import Dexie from 'dexie'

import { isTraining } from '../quiz/record.ts'
import type { AnswerRecord, StoredAnswerRecord, Training } from '../quiz/record.ts'
import { database } from './database.ts'
import { withStorageError } from './errors.ts'

export type AnswerQuery = {
  /** この日時（UNIX 時刻・ミリ秒）以降の記録だけを読む．省略時は全期間 */
  readonly since?: number
  /** この練習の記録だけを読む．省略時はすべての練習 */
  readonly training?: Training
}

/** 回答記録を 1 件追加し，採番された id を返す */
export async function addAnswer(record: AnswerRecord): Promise<number> {
  return withStorageError('回答記録を保存できませんでした', () =>
    database.answers.add({
      answeredAt: record.answeredAt,
      sessionId: record.sessionId,
      training: record.training,
      questionKey: record.questionKey,
      answerKey: record.answerKey,
      correct: record.correct,
      detail: record.detail,
    }),
  )
}

/** 回答記録を回答した日時の古い順に読む．不正な行は除外する */
export async function loadAnswers(query: AnswerQuery = {}): Promise<StoredAnswerRecord[]> {
  const since = query.since ?? -Infinity
  const rows: unknown[] = await withStorageError('回答記録を読み込めませんでした', () =>
    query.training === undefined
      ? database.answers.where('answeredAt').aboveOrEqual(since).toArray()
      : database.answers
          .where('[training+answeredAt]')
          .between([query.training, since], [query.training, Dexie.maxKey], true, true)
          .toArray(),
  )
  return rows.filter(isStoredAnswerRecord)
}

/** 回答記録をすべて削除する（アプリの設定の「記録の削除」で，利用者が確認した場合だけ呼ぶ） */
export async function deleteAllAnswers(): Promise<void> {
  await withStorageError('回答記録を削除できませんでした', () => database.answers.clear())
}

function isStoredAnswerRecord(value: unknown): value is StoredAnswerRecord {
  if (typeof value !== 'object' || value === null) {
    return false
  }
  const id: unknown = Reflect.get(value, 'id')
  const answeredAt: unknown = Reflect.get(value, 'answeredAt')
  const detail: unknown = Reflect.get(value, 'detail')
  return (
    typeof id === 'number' &&
    typeof answeredAt === 'number' &&
    Number.isFinite(answeredAt) &&
    typeof Reflect.get(value, 'sessionId') === 'string' &&
    isTraining(Reflect.get(value, 'training')) &&
    typeof Reflect.get(value, 'questionKey') === 'string' &&
    typeof Reflect.get(value, 'answerKey') === 'string' &&
    typeof Reflect.get(value, 'correct') === 'boolean' &&
    typeof detail === 'object' &&
    detail !== null &&
    !Array.isArray(detail)
  )
}
