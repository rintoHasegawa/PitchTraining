// 設定の読み書き（SPEC_03「設定」）．練習ごとの設定の型に依存しないよう，キーと検証関数で読む

import { validateAppSettings } from '../quiz/appSettings.ts'
import type { AppSettings } from '../quiz/appSettings.ts'
import type { Training } from '../quiz/record.ts'
import { database } from './database.ts'
import { withStorageError } from './errors.ts'

/** 設定のキー（SPEC_03「設定」の表） */
export type SettingKey = `training:${Training}` | 'app'

export const APP_SETTING_KEY = 'app' satisfies SettingKey

export function trainingSettingKey(training: Training): SettingKey {
  return `training:${training}`
}

/**
 * 設定を読む．保存が無い・不正な場合の初期値への置き換えは validate に任せる
 * （保存が無いときは validate(undefined) の結果を返す）
 */
export async function loadSetting<T>(key: SettingKey, validate: (value: unknown) => T): Promise<T> {
  const row = await withStorageError('設定を読み込めませんでした', () => database.settings.get(key))
  return validate(row?.value)
}

export async function saveSetting(key: SettingKey, value: unknown): Promise<void> {
  await withStorageError('設定を保存できませんでした', () => database.settings.put({ key, value }))
}

/** 保存した設定を削除する（初期設定に戻す） */
export async function deleteSetting(key: SettingKey): Promise<void> {
  await withStorageError('設定を削除できませんでした', () => database.settings.delete(key))
}

export async function loadAppSettings(): Promise<AppSettings> {
  return loadSetting(APP_SETTING_KEY, validateAppSettings)
}

export async function saveAppSettings(settings: AppSettings): Promise<void> {
  await saveSetting(APP_SETTING_KEY, settings)
}
