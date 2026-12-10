// ホームのカードに出す出題範囲の要約（SPEC_01「ホーム画面」: 例「5 種類・上行」）

import {
  INTERVAL_DIRECTION_NAMES,
  validateIntervalSettings,
} from '../../../quiz/interval/settings.ts'
import type { IntervalSettings } from '../../../quiz/interval/settings.ts'
import { validateChordSettings } from '../../../quiz/chord/settings.ts'
import { validateMelodySettings } from '../../../quiz/melody/settings.ts'
import { validateNoteSettings } from '../../../quiz/note/settings.ts'
import type { Training } from '../../../quiz/record.ts'
import { trainingSettingKey } from '../../../storage/settings.ts'
import { loadSettingOrDefault } from '../../hooks/useStoredSetting.ts'
import {
  summarizeChordSettings,
  summarizeMelodySettings,
  summarizeNoteSettings,
} from '../trainingSettings/settingsSummary.ts'

export function summarizeIntervalSettings(settings: IntervalSettings): string {
  const directions = settings.directions.map((direction) => INTERVAL_DIRECTION_NAMES[direction])
  return [`${settings.intervals.length} 種類`, ...directions].join('・')
}

/** 保存された設定を読んで要約にする */
export async function loadTrainingSummary(training: Training): Promise<string | null> {
  switch (training) {
    case 'interval':
      return summarizeIntervalSettings(
        await loadSettingOrDefault(trainingSettingKey('interval'), validateIntervalSettings),
      )
    case 'note':
      return summarizeNoteSettings(
        await loadSettingOrDefault(trainingSettingKey('note'), validateNoteSettings),
      )
    case 'chord':
      return summarizeChordSettings(
        await loadSettingOrDefault(trainingSettingKey('chord'), validateChordSettings),
      )
    case 'melody':
      return summarizeMelodySettings(
        await loadSettingOrDefault(trainingSettingKey('melody'), validateMelodySettings),
      )
  }
}
