// 和音の種類を練習画面に渡す形にする（SPEC_02「和音の種類」）

import {
  buildChordMidis,
  CHORD_KEYS,
  CHORD_NAMES,
  CHORD_SYMBOLS,
  isChordKey,
} from '../../../quiz/music/chord.ts'
import type { ChordKey } from '../../../quiz/music/chord.ts'
import { formatPitchClass, midiToPitchClass } from '../../../quiz/music/note.ts'
import type { NoteNotation } from '../../../quiz/music/note.ts'
import type { Random } from '../../../quiz/music/random.ts'
import { buildChordComparisonNotes, generateChordQuestion } from '../../../quiz/chord/generate.ts'
import type { ChordQuestion } from '../../../quiz/chord/generate.ts'
import { judgeChordAnswer } from '../../../quiz/chord/judge.ts'
import type { ChordSettings } from '../../../quiz/chord/settings.ts'
import type { PracticeDefinition } from './practiceDefinition.ts'

/** ボタンの表示（SPEC_02「和音の種類」: 短縮形を併記する．例: 「マイナーセブンス（m7）」） */
export function formatChordOption(chordKey: ChordKey): string {
  return `${CHORD_NAMES[chordKey]}（${CHORD_SYMBOLS[chordKey]}）`
}

/**
 * 回答後に出す構成音（SPEC_02「和音の種類」: 鳴った音を低い順に．例: 「構成音: ミ・ソ#・シ」）．
 * 転回形では一番下の音から並ぶ
 */
export function formatChordNoteNames(question: ChordQuestion, notation: NoteNotation): string {
  const { rootMidi, inversion } = question.detail
  const names = buildChordMidis(rootMidi, question.questionKey, inversion).map((midi) =>
    formatPitchClass(midiToPitchClass(midi), notation),
  )
  return `構成音: ${names.join('・')}`
}

export function createChordPractice(
  settings: ChordSettings,
  random: Random,
  notation: NoteNotation,
): PracticeDefinition<ChordQuestion, ChordKey> {
  return {
    // SPEC_01「選択肢の並べ方」: 有効にした和音だけを SPEC_02 の表の順に固定で並べる
    options: CHORD_KEYS.filter((key) => settings.chords.includes(key)),
    optionLabel: formatChordOption,
    generate: (previous) => generateChordQuestion(settings, random, previous),
    judge: judgeChordAnswer,
    // SPEC_02「和音の種類」: 問題と同じ根音・鳴らし方・転回形でタップした和音を鳴らす
    optionNotes: buildChordComparisonNotes,
    answerNote: settings.showNoteNames
      ? (question) => formatChordNoteNames(question, notation)
      : undefined,
  }
}

/**
 * 回答記録のキー（和音の種類）を画面に出す名前にする（結果画面の「間違えた問題」等）．
 * 和音のキーでないものはそのまま返す（表示で例外を出して画面を止めないため）
 */
export function formatChordKey(key: string): string {
  return isChordKey(key) ? CHORD_NAMES[key] : key
}
