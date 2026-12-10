// 和音の種類の練習の設定（SPEC_02「和音の種類」の「設定項目」・SPEC_03「設定」）

import { CHORD_KEYS } from '../music/chord.ts'
import type { ChordKey } from '../music/chord.ts'
import { CHORD_ROOT_RANGE_KEYS } from '../music/range.ts'
import type { ChordRootRangeKey } from '../music/range.ts'
import { getField, isOneOf, pickValidChoices } from '../validation.ts'

/** 鳴らし方: 同時／分散（低い音から順に） */
export const CHORD_DIRECTIONS = ['harmonic', 'arpeggio'] as const
export type ChordDirection = (typeof CHORD_DIRECTIONS)[number]

export const CHORD_DIRECTION_NAMES: Readonly<Record<ChordDirection, string>> = {
  harmonic: '同時',
  arpeggio: '分散',
}

/** 転回形: 基本形のみ／転回形を含む */
export const CHORD_INVERSION_MODES = ['rootPosition', 'withInversions'] as const
export type ChordInversionMode = (typeof CHORD_INVERSION_MODES)[number]

export const CHORD_INVERSION_MODE_NAMES: Readonly<Record<ChordInversionMode, string>> = {
  rootPosition: '基本形のみ',
  withInversions: '転回形を含む',
}

export type ChordSettings = {
  /** 出題する和音（2 つ以上．SPEC_02 の表の順） */
  readonly chords: readonly ChordKey[]
  /** 鳴らし方（1 つ以上．複数のときは問題ごとにランダムに選ぶ） */
  readonly directions: readonly ChordDirection[]
  readonly inversionMode: ChordInversionMode
  /** 根音の音域 */
  readonly range: ChordRootRangeKey
  /** 回答後に構成音の音名を表示するか */
  readonly showNoteNames: boolean
}

/** 出題する和音の最小数（SPEC_02「和音の種類」: 2 つ以上） */
export const MIN_CHORD_COUNT = 2
/** 鳴らし方の最小数（SPEC_02「和音の種類」: 1 つ以上．複数選択可） */
export const MIN_DIRECTION_COUNT = 1

export const DEFAULT_CHORD_SETTINGS: ChordSettings = {
  chords: ['maj', 'min', 'dim', 'aug'],
  directions: ['harmonic'],
  inversionMode: 'rootPosition',
  range: 'normal',
  showNoteNames: true,
}

/**
 * 保存されていた値を検証して設定にする．
 * 不正な項目（選択肢に無い値，有効な和音が 2 つ未満等）は，その項目だけ初期値に戻す（SPEC_03「設定」）
 */
export function validateChordSettings(value: unknown): ChordSettings {
  const chords = pickValidChoices(getField(value, 'chords'), CHORD_KEYS, MIN_CHORD_COUNT)
  const directions = pickValidChoices(
    getField(value, 'directions'),
    CHORD_DIRECTIONS,
    MIN_DIRECTION_COUNT,
  )
  const inversionMode = getField(value, 'inversionMode')
  const range = getField(value, 'range')
  const showNoteNames = getField(value, 'showNoteNames')
  return {
    chords: chords ?? DEFAULT_CHORD_SETTINGS.chords,
    directions: directions ?? DEFAULT_CHORD_SETTINGS.directions,
    inversionMode: isOneOf(CHORD_INVERSION_MODES, inversionMode)
      ? inversionMode
      : DEFAULT_CHORD_SETTINGS.inversionMode,
    range: isOneOf(CHORD_ROOT_RANGE_KEYS, range) ? range : DEFAULT_CHORD_SETTINGS.range,
    showNoteNames:
      typeof showNoteNames === 'boolean' ? showNoteNames : DEFAULT_CHORD_SETTINGS.showNoteNames,
  }
}
