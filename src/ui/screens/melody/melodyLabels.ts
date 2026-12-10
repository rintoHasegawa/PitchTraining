// メロディの音・回答記録のキーを画面に出す文字列にする（SPEC_02「メロディの聴き取り」）

import { MELODY_MIDIS } from '../../../quiz/melody/generate.ts'
import {
  formatPitchClass,
  midiToOctave,
  midiToPitchClass,
  noteNameToMidi,
} from '../../../quiz/music/note.ts'
import type { NoteNotation } from '../../../quiz/music/note.ts'

const LOWEST_OCTAVE = midiToOctave(MELODY_MIDIS[0])
const MELODY_KEY_PATTERN = /^len(\d+)$/

/**
 * メロディの音を音名ボタン等に出す名前にする．
 * C4〜C5 の 1 オクターブ分なので，上のドだけ「高いド」と区別する（SPEC_02 の書き方に合わせる）
 */
export function formatMelodyMidi(midi: number, notation: NoteNotation): string {
  const name = formatPitchClass(midiToPitchClass(midi), notation)
  return midiToOctave(midi) > LOWEST_OCTAVE ? `高い${name}` : name
}

/** 正解のキー（`len3` 等）を画面に出す名前（「3 音」）にする．形が違うキーはそのまま返す */
export function formatMelodyKey(key: string): string {
  const match = MELODY_KEY_PATTERN.exec(key)
  return match === null ? key : `${match[1]} 音`
}

/**
 * 回答のキー（`C4,D4,E4`）を画面に出す並び（「ド・レ・ミ」）にする．
 * 音名として読めない場合はそのまま返す（表示で例外を出して画面を止めないため）
 */
export function formatMelodyAnswerKeyLabel(answerKey: string, notation: NoteNotation): string {
  try {
    return answerKey
      .split(',')
      .map((noteName) => formatMelodyMidi(noteNameToMidi(noteName), notation))
      .join('・')
  } catch (error) {
    console.error('メロディの回答を表示用に変換できませんでした', error)
    return answerKey
  }
}
