// 練習の設定の項目で共通に使う選択肢と文言（音程・単音・和音・メロディの設定フォーム）

import { midiToNoteName } from '../../../quiz/music/note.ts'
import { RANGE_NAMES } from '../../../quiz/music/range.ts'
import type { MidiRange, RangeKey } from '../../../quiz/music/range.ts'

/** 真偽の項目の選択肢（「はい」側を先に並べる） */
export const BOOLEAN_OPTIONS = [true, false] as const

/** 音域の選択肢の文言（例: 「ふつう（C3〜C5）」）．ranges は練習ごとの音域の表 */
export function formatRangeLabel<K extends RangeKey>(
  ranges: Readonly<Record<K, MidiRange>>,
  range: K,
): string {
  const { lowMidi, highMidi } = ranges[range]
  return `${RANGE_NAMES[range]}（${midiToNoteName(lowMidi)}〜${midiToNoteName(highMidi)}）`
}
