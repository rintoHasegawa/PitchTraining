// Dexie のデータベース定義（SPEC_03「保存するデータ」）．この層の外には Dexie の型を出さない

import Dexie from 'dexie'
import type { EntityTable } from 'dexie'

import type { StoredAnswerRecord } from '../quiz/record.ts'

/** 設定の行（値は練習ごとに形が異なるため，読み込み時に検証関数で型を付ける） */
export type SettingRow = {
  readonly key: string
  readonly value: unknown
}

const DATABASE_NAME = 'pitch-training'

// Dexie 公式の推奨する書き方．テーブルの型は stores() の定義と対応させる必要があり，型で表現できないためアサーションを使う
export const database = new Dexie(DATABASE_NAME) as Dexie & {
  answers: EntityTable<StoredAnswerRecord, 'id'>
  settings: EntityTable<SettingRow, 'key'>
}

// SPEC_03「データ構造の変更」: 構造を変えるときは版数を上げ，既存の記録を保ったまま移行する
database.version(1).stores({
  answers: '++id, answeredAt, [training+answeredAt], sessionId',
  settings: 'key',
})

/** テスト用: データベースを削除して空にする（削除後の最初の読み書きで自動的に開き直す） */
export async function resetDatabaseForTest(): Promise<void> {
  await database.delete({ disableAutoOpen: false })
}
