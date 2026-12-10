// ホームのカードに出す出題範囲の要約を，保存された設定から作る（要約の文面は settingsSummary.ts）

import type { Training } from '../../../quiz/record.ts'
import { loadTrainingSettingsOrDefault } from '../../hooks/useStoredSetting.ts'
import {
  summarizeChordSettings,
  summarizeIntervalSettings,
  summarizeMelodySettings,
  summarizeNoteSettings,
} from '../trainingSettings/settingsSummary.ts'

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
