// 保存された設定から作る要約の特性化テスト（音程の要約の文面と，練習ごとの振り分け）

import { afterEach, beforeEach, describe, expect, test } from 'vitest'

import { DEFAULT_INTERVAL_SETTINGS } from '../../../quiz/interval/settings.ts'
import { resetDatabaseForTest } from '../../../storage/database.ts'
import { saveSetting, trainingSettingKey } from '../../../storage/settings.ts'
import { loadTrainingSummary } from './trainingSummary.ts'

beforeEach(async () => {
  await resetDatabaseForTest()
})

afterEach(async () => {
  await resetDatabaseForTest()
})

describe('loadTrainingSummary', () => {
  test('音程の初期設定は「5 種類・上行」', async () => {
    expect(await loadTrainingSummary('interval')).toBe('5 種類・上行')
  })

  // 保存した並びではなく，読み込み時の検証でそろえられた並び（上行・下行・同時）で出る
  test('音程で鳴らし方を複数選ぶと「・」でつなぐ', async () => {
    await saveSetting(trainingSettingKey('interval'), {
      ...DEFAULT_INTERVAL_SETTINGS,
      intervals: ['m3', 'M3'],
      directions: ['descending', 'harmonic', 'ascending'],
    })
    expect(await loadTrainingSummary('interval')).toBe('2 種類・上行・下行・同時')
  })

  test('音程以外は初期設定でそれぞれの要約を返す', async () => {
    expect(await loadTrainingSummary('note')).toBe('7 音・基準音あり')
    expect(await loadTrainingSummary('chord')).toBe('4 種類・同時')
    expect(await loadTrainingSummary('melody')).toBe('3 音・3 度まで')
  })
})
