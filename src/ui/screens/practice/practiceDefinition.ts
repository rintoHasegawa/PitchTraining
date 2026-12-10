// 練習の種類ごとの差（問題の生成・選択肢・判定・聴き比べの音）をまとめた型．
// 練習画面と reducer はこの型を通して種類を問わずに動く

import type { ScheduledNote } from '../../../quiz/music/scheduledNote.ts'

/** 練習画面が問題に求める最小限の形（正解のキーと鳴らす音） */
export type PracticeQuestion<K extends string> = {
  readonly questionKey: K
  readonly notes: readonly ScheduledNote[]
}

export type PracticeDefinition<Q extends PracticeQuestion<K>, K extends string> = {
  /** 選択肢（SPEC_01「選択肢の並べ方」: 有効なものだけを固定の順で並べる） */
  readonly options: readonly K[]
  readonly optionLabel: (key: K) => string
  /** 次の問題を作る．previous は直前の問題（最初の問題では null） */
  readonly generate: (previous: Q | null) => Q
  readonly judge: (question: Q, answerKey: K) => boolean
  /** 回答後に選択肢をタップしたときに鳴らす音（聴き比べ用） */
  readonly optionNotes: (question: Q, answerKey: K) => readonly ScheduledNote[]
}
