// メロディの聴き取りの正誤判定（SPEC_02「正誤と記録」・「メロディの聴き取り」の「正誤」）

import type { MelodyQuestion } from './generate.ts'

export type MelodyJudgement = {
  /** すべての音が合っていれば正解 */
  readonly isCorrect: boolean
  /** 位置ごとの正誤（回答後にどの音を間違えたかを表示するため） */
  readonly positions: readonly boolean[]
}

/**
 * 入力した音の並び（MIDI ノート番号．最初の音を表示する場合は入力済みの 1 音目を含む）を判定する．
 * 音の数が問題と違う入力は画面の誤りなので例外を投げる
 */
export function judgeMelodyAnswer(
  question: MelodyQuestion,
  answerMidis: readonly number[],
): MelodyJudgement {
  const { midis } = question.detail
  if (answerMidis.length !== midis.length) {
    throw new Error(`回答の音の数が問題と違います: ${answerMidis.length}（問題は ${midis.length}）`)
  }
  const positions = midis.map((midi, index) => midi === answerMidis[index])
  return { isCorrect: positions.every((isCorrect) => isCorrect), positions }
}
