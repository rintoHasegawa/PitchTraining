// 回答記録のキー（正解のキー・回答したキー）を画面に出す名前にする．結果画面と成績画面で使う
// 練習の種類ごとにキーの形が違う（SPEC_03「問題の表現」）ため，種類ごとに変換を引けるようにする

import { CHORD_NAMES, isChordKey } from '../../quiz/music/chord.ts'
import { INTERVAL_NAMES, isIntervalKey } from '../../quiz/music/interval.ts'
import { formatPitchClass, isPitchClass } from '../../quiz/music/note.ts'
import type { NoteNotation } from '../../quiz/music/note.ts'
import type { Training } from '../../quiz/record.ts'
import { formatMelodyAnswerKeyLabel, formatMelodyKey } from './melodyLabels.ts'

type KeyFormatter = (key: string, notation: NoteNotation) => string

type AnswerKeyLabels = {
  /** 正解のキー（成績の集計単位） */
  readonly question: KeyFormatter
  /** 回答したキー（メロディは入力した音の並びなので，正解のキーと形が違う） */
  readonly answer: KeyFormatter
}

// 知らないキーは，表示で例外を出して画面を止めないよう，そのまま出す
const formatIntervalKey: KeyFormatter = (key) => (isIntervalKey(key) ? INTERVAL_NAMES[key] : key)

/** 音名のキーを画面に出す名前にする．音名でないキーはそのまま返す */
export function formatNoteKey(key: string, notation: NoteNotation): string {
  return isPitchClass(key) ? formatPitchClass(key, notation) : key
}

/** 和音の種類のキーを画面に出す名前にする．和音のキーでないものはそのまま返す */
export function formatChordKey(key: string): string {
  return isChordKey(key) ? CHORD_NAMES[key] : key
}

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
