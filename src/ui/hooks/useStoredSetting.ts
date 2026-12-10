import { useEffect, useState } from 'react'

import { deleteSetting, loadSetting, saveSetting } from '../../storage/settings.ts'
import type { SettingKey } from '../../storage/settings.ts'

/**
 * 保存できなかった設定（キーごと）．アプリを開いている間はこちらを優先して読む
 * （error-handling「画面での扱い」: 設定を保存できなかったときも，変更はその回の練習には反映する）
 */
const unsavedSettings = new Map<SettingKey, unknown>()

/**
 * 設定を読む．読み込みに失敗したときは初期値（validate(undefined)）で続ける
 * （練習を続けられることを優先する．error-handling「エラーの分類と扱い」）
 */
export async function loadSettingOrDefault<T>(
  key: SettingKey,
  validate: (value: unknown) => T,
): Promise<T> {
  if (unsavedSettings.has(key)) {
    return validate(unsavedSettings.get(key))
  }
  try {
    return await loadSetting(key, validate)
  } catch (error) {
    console.error('設定を読み込めませんでした', error)
    return validate(undefined)
  }
}

export type StoredSetting<T> = {
  /** 読み込み中は null */
  readonly value: T | null
  /** 直前の保存（変更・初期設定に戻す）に失敗したか */
  readonly hasSaveError: boolean
  /** 変更して即時に保存する（SPEC_01「練習の設定画面」: 保存ボタンは無い） */
  readonly change: (next: T) => void
  /** 保存した設定を消して初期値に戻す */
  readonly reset: () => void
}

/** 設定画面用: 設定を読み込み，変更をその場で保存する */
export function useStoredSetting<T>(
  key: SettingKey,
  validate: (value: unknown) => T,
): StoredSetting<T> {
  const [value, setValue] = useState<T | null>(null)
  const [hasSaveError, setHasSaveError] = useState(false)

  useEffect(() => {
    let isActive = true
    void loadSettingOrDefault(key, validate).then((loaded) => {
      if (isActive) setValue(loaded)
    })
    return () => {
      isActive = false
    }
  }, [key, validate])

  function handleSaved() {
    unsavedSettings.delete(key)
    setHasSaveError(false)
  }

  function handleSaveFailed(next: unknown, error: unknown) {
    console.error('設定を保存できませんでした', error)
    unsavedSettings.set(key, next)
    setHasSaveError(true)
  }

  function change(next: T) {
    setValue(next)
    saveSetting(key, next).then(handleSaved, (error: unknown) => handleSaveFailed(next, error))
  }

  function reset() {
    const initial = validate(undefined)
    setValue(initial)
    deleteSetting(key).then(handleSaved, (error: unknown) => handleSaveFailed(initial, error))
  }

  return { value, hasSaveError, change, reset }
}
