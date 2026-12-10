// メロディの音・回答記録のキーを画面に出す文字列にする（SPEC_02「メロディの聴き取り」）

import type { MelodyScale } from '../../../quiz/melody/settings.ts'
import {
  PITCH_CLASSES,
  formatPitchClass,
  midiToOctave,
  midiToPitchClass,
  noteNameToMidi,
} from '../../../quiz/music/note.ts'
import type { NoteNotation } from '../../../quiz/music/note.ts'

// SPEC_01「メロディの入力」: 3 オクターブ目に「低い」，5 オクターブ目に「高い」を付ける（4 オクターブ目は無印）
const MIDDLE_OCTAVE = 4
const MELODY_KEY_PATTERN = /^len(\d+)$/

/**
 * メロディの音の名前を，高さの区別（「低い」「高い」．4 オクターブ目は空）と音名に分けて返す．
 * 音名ボタンで区別の後ろだけを改行できるようにするため
 */
export function formatMelodyMidiParts(
  midi: number,
  notation: NoteNotation,
): { readonly prefix: string; readonly name: string } {
  const name = formatPitchClass(midiToPitchClass(midi), notation)
  const octave = midiToOctave(midi)
  if (octave < MIDDLE_OCTAVE) return { prefix: '低い', name }
  if (octave > MIDDLE_OCTAVE) return { prefix: '高い', name }
  return { prefix: '', name }
}

/**
 * メロディの音を音名ボタン等に出す名前にする．
 * 4 オクターブ目より低い音に「低い」，高い音に「高い」を付ける（例: 低いソ・ソ・高いソ）
 */
export function formatMelodyMidi(midi: number, notation: NoteNotation): string {
  const { prefix, name } = formatMelodyMidiParts(midi, notation)
  return `${prefix}${name}`
}

/**
 * 調の表示（「調: ソ長調」「調: ラ短調」．CDE 表記では「調: G長調」）を作る．
 * 半音階では調を表示しないため null を返す（SPEC_01「メロディの入力」）
 */
export function formatMelodyKeyName(
  scale: MelodyScale,
  tonicPc: number,
  notation: NoteNotation,
): string | null {
  if (scale === 'chromatic') return null
  if (!Number.isInteger(tonicPc) || tonicPc < 0 || tonicPc >= PITCH_CLASSES.length) {
    throw new Error(`主音が不正です: ${tonicPc}`)
  }
  const tonicName = formatPitchClass(PITCH_CLASSES[tonicPc], notation)
  return `調: ${tonicName}${scale === 'major' ? '長調' : '短調'}`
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
