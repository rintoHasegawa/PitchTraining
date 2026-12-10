// ホームのカードに出す出題範囲の要約（SPEC_01「ホーム画面」: 例「5 種類・上行」）

import { CHORD_DIRECTION_NAMES } from '../../../quiz/chord/settings.ts'
import type { ChordSettings } from '../../../quiz/chord/settings.ts'
import { INTERVAL_DIRECTION_NAMES } from '../../../quiz/interval/settings.ts'
import type { IntervalSettings } from '../../../quiz/interval/settings.ts'
import { MELODY_LEAP_LIMIT_NAMES } from '../../../quiz/melody/settings.ts'
import type { MelodySettings } from '../../../quiz/melody/settings.ts'
import type { NoteSettings } from '../../../quiz/note/settings.ts'

/** 例: 「5 種類・上行」（鳴らし方を複数選んだ場合は「上行・下行」） */
export function summarizeIntervalSettings(settings: IntervalSettings): string {
  const directions = settings.directions.map((direction) => INTERVAL_DIRECTION_NAMES[direction])
  return [`${settings.intervals.length} 種類`, ...directions].join('・')
}

/** 例: 「7 音・基準音あり」 */
export function summarizeNoteSettings(settings: NoteSettings): string {
  return `${settings.pitchClasses.length} 音・基準音${settings.hasReference ? 'あり' : 'なし'}`
}

/** 例: 「4 種類・同時」（鳴らし方を複数選んだ場合は「同時／分散」） */
export function summarizeChordSettings(settings: ChordSettings): string {
  const directions = settings.directions.map((direction) => CHORD_DIRECTION_NAMES[direction])
  return `${settings.chords.length} 種類・${directions.join('／')}`
}

/** 例: 「3 音・3 度まで」 */
export function summarizeMelodySettings(settings: MelodySettings): string {
  return `${settings.length} 音・${MELODY_LEAP_LIMIT_NAMES[settings.leapLimit]}`
}
