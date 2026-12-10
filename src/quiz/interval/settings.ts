// 音程の練習の設定（SPEC_02「音程」の「設定項目」・SPEC_03「設定」）

import { INTERVAL_KEYS } from '../music/interval.ts'
import type { IntervalKey } from '../music/interval.ts'
import { isRangeKey } from '../music/range.ts'
import type { RangeKey } from '../music/range.ts'
import { getField, pickValidChoices } from '../validation.ts'

/** 鳴らし方: 上行（低い音 → 高い音）／下行／同時 */
export const INTERVAL_DIRECTIONS = ['ascending', 'descending', 'harmonic'] as const
export type IntervalDirection = (typeof INTERVAL_DIRECTIONS)[number]

export const INTERVAL_DIRECTION_NAMES: Readonly<Record<IntervalDirection, string>> = {
  ascending: '上行',
  descending: '下行',
  harmonic: '同時',
}

export type IntervalSettings = {
  /** 出題する音程（2 つ以上．間隔の狭い順） */
  readonly intervals: readonly IntervalKey[]
  /** 鳴らし方（1 つ以上．複数のときは問題ごとにランダムに選ぶ） */
  readonly directions: readonly IntervalDirection[]
  readonly range: RangeKey
  /** 回答後に 2 音の音名を表示するか */
  readonly showNoteNames: boolean
}

/** 出題する音程の最小数（SPEC_02「音程」: 2 つ以上） */
export const MIN_INTERVAL_COUNT = 2
/** 鳴らし方の最小数（1 つ以上） */
export const MIN_DIRECTION_COUNT = 1

export const DEFAULT_INTERVAL_SETTINGS: IntervalSettings = {
  intervals: ['M2', 'M3', 'P4', 'P5', 'P8'],
  directions: ['ascending'],
  range: 'normal',
  showNoteNames: true,
}

/**
 * 保存されていた値を検証して設定にする．
 * 不正な項目（選択肢に無い値，有効な音程が 2 つ未満等）は，その項目だけ初期値に戻す（SPEC_03「設定」）
 */
export function validateIntervalSettings(value: unknown): IntervalSettings {
  const intervals = pickValidChoices(
    getField(value, 'intervals'),
    INTERVAL_KEYS,
    MIN_INTERVAL_COUNT,
  )
  const directions = pickValidChoices(
    getField(value, 'directions'),
    INTERVAL_DIRECTIONS,
    MIN_DIRECTION_COUNT,
  )
  const range = getField(value, 'range')
  const showNoteNames = getField(value, 'showNoteNames')
  return {
    intervals: intervals ?? DEFAULT_INTERVAL_SETTINGS.intervals,
    directions: directions ?? DEFAULT_INTERVAL_SETTINGS.directions,
    range: isRangeKey(range) ? range : DEFAULT_INTERVAL_SETTINGS.range,
    showNoteNames:
      typeof showNoteNames === 'boolean' ? showNoteNames : DEFAULT_INTERVAL_SETTINGS.showNoteNames,
  }
}
