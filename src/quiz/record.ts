// 練習の種類と回答記録の型（SPEC_03「問題の表現」「回答記録」）
// 出題・保存・集計・画面の各層が共通で使う

export const TRAININGS = ['interval', 'note', 'chord', 'melody'] as const
export type Training = (typeof TRAININGS)[number]

export const TRAINING_NAMES: Readonly<Record<Training, string>> = {
  interval: '音程',
  note: '単音',
  chord: '和音',
  melody: 'メロディ',
}

export function isTraining(value: unknown): value is Training {
  return TRAININGS.some((training) => training === value)
}

/** 1 回の回答の記録．保存後は更新しない */
export type AnswerRecord = {
  /** 回答した日時（UNIX 時刻・ミリ秒） */
  readonly answeredAt: number
  /** 練習 1 回分をまとめる ID（練習の開始ごとに発行） */
  readonly sessionId: string
  readonly training: Training
  /** 正解のキー（成績の集計単位．メロディは `len4` 等） */
  readonly questionKey: string
  /** 回答したキー（メロディは入力した音の並び．例: `C4,D4,E4`） */
  readonly answerKey: string
  readonly correct: boolean
  /** 補足（1 音目の高さ，鳴らし方，メロディの正解の並び等） */
  readonly detail: Readonly<Record<string, unknown>>
}

/** 保存済みの回答記録（自動採番の id 付き） */
export type StoredAnswerRecord = AnswerRecord & { readonly id: number }
