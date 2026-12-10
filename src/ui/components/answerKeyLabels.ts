// 回答記録のキー（正解のキー・回答したキー）を画面に出す名前にする．結果画面と成績画面で使う
// 練習の種類ごとにキーの形が違う（SPEC_03「問題の表現」）ため，種類ごとに変換を引けるようにする

import { INTERVAL_NAMES, isIntervalKey } from '../../quiz/music/interval.ts'
import type { NoteNotation } from '../../quiz/music/note.ts'
import type { Training } from '../../quiz/record.ts'
import { formatMelodyAnswerKeyLabel, formatMelodyKey } from '../screens/melody/melodyLabels.ts'
import { formatChordKey } from '../screens/practice/chordPractice.ts'
import { formatNoteKey } from '../screens/practice/notePractice.ts'

type KeyFormatter = (key: string, notation: NoteNotation) => string

type AnswerKeyLabels = {
  /** 正解のキー（成績の集計単位） */
  readonly question: KeyFormatter
  /** 回答したキー（メロディは入力した音の並びなので，正解のキーと形が違う） */
  readonly answer: KeyFormatter
}

// 知らないキーは，表示で例外を出して画面を止めないよう，そのまま出す
const formatIntervalKey: KeyFormatter = (key) => (isIntervalKey(key) ? INTERVAL_NAMES[key] : key)

/** 練習の種類ごとの変換 */
const ANSWER_KEY_LABELS: Readonly<Record<Training, AnswerKeyLabels>> = {
  interval: { question: formatIntervalKey, answer: formatIntervalKey },
  note: { question: formatNoteKey, answer: formatNoteKey },
  chord: { question: (key) => formatChordKey(key), answer: (key) => formatChordKey(key) },
  // 正解のキーは音の数（len3），回答のキーは入力した音の並び（C4,D4,E4）
  melody: {
    question: (key) => formatMelodyKey(key),
    answer: formatMelodyAnswerKeyLabel,
  },
}

export function formatQuestionKey(training: Training, key: string, notation: NoteNotation): string {
  return ANSWER_KEY_LABELS[training].question(key, notation)
}

export function formatAnswerKey(training: Training, key: string, notation: NoteNotation): string {
  return ANSWER_KEY_LABELS[training].answer(key, notation)
}

/** 正答率を「80%」の形にする．率が出せないとき（回答が無い・少ない）は「—」 */
export function formatRate(rate: number | null): string {
  return rate === null ? '—' : `${Math.round(rate * 100)}%`
}
