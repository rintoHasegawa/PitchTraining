// 保存できなかった設定はアプリを開いている間（モジュールの中）に残るため，テストごとに別のキーを使う

import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'

import { validateAppSettings } from '../../quiz/appSettings.ts'
import { validateChordSettings } from '../../quiz/chord/settings.ts'
import { validateIntervalSettings } from '../../quiz/interval/settings.ts'
import { validateMelodySettings } from '../../quiz/melody/settings.ts'
import { validateNoteSettings } from '../../quiz/note/settings.ts'
import { database, resetDatabaseForTest } from '../../storage/database.ts'
import { loadSetting, saveSetting, trainingSettingKey } from '../../storage/settings.ts'
import { loadSettingOrDefault, useStoredSetting } from './useStoredSetting.ts'

beforeEach(async () => {
  await resetDatabaseForTest()
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
})

afterEach(async () => {
  vi.restoreAllMocks()
  await resetDatabaseForTest()
})

describe('useStoredSetting', () => {
  test('保存した設定を読み込む', async () => {
    await saveSetting('app', { notation: 'letter', autoAdvance: false })
    const { result } = renderHook(() => useStoredSetting('app', validateAppSettings))
    await vi.waitFor(() =>
      expect(result.current.value).toEqual({ notation: 'letter', autoAdvance: false }),
    )
  })

  test('設定を読み込めないときは初期値で続ける', async () => {
    database.close()
    const { result } = renderHook(() =>
      useStoredSetting(trainingSettingKey('interval'), validateIntervalSettings),
    )
    await vi.waitFor(() =>
      expect(result.current.value).toEqual(validateIntervalSettings(undefined)),
    )
    expect(result.current.hasSaveError).toBe(false)
  })

  test('保存できなかったときは失敗を返し，変更後の値を使い続ける', async () => {
    const key = trainingSettingKey('melody')
    const { result } = renderHook(() => useStoredSetting(key, validateMelodySettings))
    await vi.waitFor(() => expect(result.current.value).not.toBeNull())

    database.close()
    const next = { ...validateMelodySettings(undefined), length: 7 as const }
    act(() => result.current.change(next))
    await vi.waitFor(() => expect(result.current.hasSaveError).toBe(true))
    expect(result.current.value).toEqual(next)

    // アプリを閉じるまでは，保存できなかった値を読む（練習の開始時の読み込みでも使われる）
    await resetDatabaseForTest()
    expect(await loadSettingOrDefault(key, validateMelodySettings)).toEqual(next)
  })

  test('「初期設定に戻す」を保存できなかったときも，初期値を使い続ける', async () => {
    const key = trainingSettingKey('chord')
    await saveSetting(key, { ...validateChordSettings(undefined), inversionMode: 'withInversions' })
    const { result } = renderHook(() => useStoredSetting(key, validateChordSettings))
    await vi.waitFor(() => expect(result.current.value?.inversionMode).toBe('withInversions'))

    database.close()
    act(() => result.current.reset())
    await vi.waitFor(() => expect(result.current.hasSaveError).toBe(true))
    expect(result.current.value).toEqual(validateChordSettings(undefined))

    // データベースには前の値が残っているが，アプリを開いている間は初期値を使う
    await resetDatabaseForTest()
    await saveSetting(key, { ...validateChordSettings(undefined), inversionMode: 'withInversions' })
    expect(await loadSettingOrDefault(key, validateChordSettings)).toEqual(
      validateChordSettings(undefined),
    )
  })

  test('保存し直せたら失敗の知らせを消し，保存した値を読む', async () => {
    const key = trainingSettingKey('note')
    const { result } = renderHook(() => useStoredSetting(key, validateNoteSettings))
    await vi.waitFor(() => expect(result.current.value).not.toBeNull())

    database.close()
    act(() => result.current.change({ ...validateNoteSettings(undefined), hasReference: false }))
    await vi.waitFor(() => expect(result.current.hasSaveError).toBe(true))

    await resetDatabaseForTest()
    const next = { ...validateNoteSettings(undefined), range: 'wide' as const }
    act(() => result.current.change(next))
    await vi.waitFor(() => expect(result.current.hasSaveError).toBe(false))
    expect(await loadSetting(key, validateNoteSettings)).toEqual(next)
    expect(await loadSettingOrDefault(key, validateNoteSettings)).toEqual(next)
  })
})
