// 正答率の計算と，回答記録の絞り込み（SPEC_03「成績の集計」）

import type { AnswerRecord, Training } from '../record.ts'

/** 回答数・正解数と正答率．回答が 1 件も無いときは率を計算できないので `rate` は null */
export type Accuracy = {
  readonly answeredCount: number
  readonly correctCount: number
  /** 0 以上 1 以下．回答数 0 のときは null */
  readonly rate: number | null
}

export function calculateAccuracy(records: readonly AnswerRecord[]): Accuracy {
  const correctCount = records.filter((record) => record.correct).length
  return toAccuracy(records.length, correctCount)
}

/** 回答数と正解数から正答率を作る */
export function toAccuracy(answeredCount: number, correctCount: number): Accuracy {
  if (!Number.isInteger(answeredCount) || !Number.isInteger(correctCount)) {
    throw new Error(`回答数と正解数は整数で指定してください: ${answeredCount}, ${correctCount}`)
  }
  if (answeredCount < 0 || correctCount < 0 || correctCount > answeredCount) {
    throw new Error(`回答数と正解数の組み合わせが不正です: ${answeredCount}, ${correctCount}`)
  }
  return {
    answeredCount,
    correctCount,
    rate: answeredCount === 0 ? null : correctCount / answeredCount,
  }
}

/** 練習の種類で絞り込む（成績画面のタブ，ホームの練習ごとのカード） */
export function filterByTraining(
  records: readonly AnswerRecord[],
  training: Training,
): AnswerRecord[] {
  return records.filter((record) => record.training === training)
}
