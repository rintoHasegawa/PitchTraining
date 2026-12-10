// ホームのカードに出す出題範囲の要約（SPEC_01「ホーム画面」: 例「5 種類・上行」）

import { INTERVAL_DIRECTION_NAMES } from '../../../quiz/interval/settings.ts'
import type { IntervalSettings } from '../../../quiz/interval/settings.ts'
import type { Training } from '../../../quiz/record.ts'
import { loadTrainingSettingsOrDefault } from '../../hooks/useStoredSetting.ts'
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
      return summarizeIntervalSettings(await loadTrainingSettingsOrDefault('interval'))
    case 'note':
      return summarizeNoteSettings(await loadTrainingSettingsOrDefault('note'))
    case 'chord':
      return summarizeChordSettings(await loadTrainingSettingsOrDefault('chord'))
    case 'melody':
      return summarizeMelodySettings(await loadTrainingSettingsOrDefault('melody'))
  }
}
