// 単音の音名当ての設定（SPEC_02「単音の音名当て」の「設定項目」・SPEC_03「設定」）

import { PITCH_CLASSES } from '../music/note.ts'
import type { PitchClass } from '../music/note.ts'
import { isRangeKey } from '../music/range.ts'
import type { RangeKey } from '../music/range.ts'

export type NoteSettings = {
  /** 出題する音名（2 つ以上．低い順） */
  readonly pitchClasses: readonly PitchClass[]
  /** 問題の前に基準音（C4）を鳴らす */
  readonly hasReference: boolean
  readonly range: RangeKey
}

/** 出題する音名の最小数（SPEC_02「単音の音名当て」: 2 つ以上） */
export const MIN_PITCH_CLASS_COUNT = 2

export const DEFAULT_NOTE_SETTINGS: NoteSettings = {
  pitchClasses: ['C', 'D', 'E', 'F', 'G', 'A', 'B'],
  hasReference: true,
  range: 'narrow',
}

function isPitchClass(value: unknown): value is PitchClass {
  return PITCH_CLASSES.some((pitchClass) => pitchClass === value)
}

/**
 * 選択肢の一覧に含まれる値だけを，一覧の順に重複なく取り出す．
 * 配列でない・残りが最小数に満たない場合は null（呼び出し元で初期値に戻す）
 */
function pickValidChoices<T>(
  value: unknown,
  choices: readonly T[],
  isChoice: (item: unknown) => item is T,
  minCount: number,
): T[] | null {
  if (!Array.isArray(value)) return null
  const selected: unknown[] = value
  const valid = choices.filter((choice) =>
    selected.some((item) => isChoice(item) && item === choice),
  )
  return valid.length >= minCount ? valid : null
}

function getField(value: unknown, key: string): unknown {
  if (typeof value !== 'object' || value === null) return undefined
  return Reflect.get(value, key)
}

/**
 * 保存されていた値を検証して設定にする．
 * 不正な項目（選択肢に無い値，有効な音名が 2 つ未満等）は，その項目だけ初期値に戻す（SPEC_03「設定」）
 */
export function validateNoteSettings(value: unknown): NoteSettings {
  const pitchClasses = pickValidChoices(
    getField(value, 'pitchClasses'),
    PITCH_CLASSES,
    isPitchClass,
    MIN_PITCH_CLASS_COUNT,
  )
  const hasReference = getField(value, 'hasReference')
  const range = getField(value, 'range')
  return {
    pitchClasses: pitchClasses ?? DEFAULT_NOTE_SETTINGS.pitchClasses,
    hasReference:
      typeof hasReference === 'boolean' ? hasReference : DEFAULT_NOTE_SETTINGS.hasReference,
    range: isRangeKey(range) ? range : DEFAULT_NOTE_SETTINGS.range,
  }
}
