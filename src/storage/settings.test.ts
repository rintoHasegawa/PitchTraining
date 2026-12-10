import { beforeEach, describe, expect, test, vi } from 'vitest'

import { DEFAULT_APP_SETTINGS, validateAppSettings } from '../quiz/appSettings.ts'
import { DEFAULT_INTERVAL_SETTINGS, validateIntervalSettings } from '../quiz/interval/settings.ts'
import { database, resetDatabaseForTest } from './database.ts'
import { StorageError } from './errors.ts'
import { deleteSetting, loadSetting, saveSetting, trainingSettingKey } from './settings.ts'

beforeEach(async () => {
  await resetDatabaseForTest()
})

describe('trainingSettingKey', () => {
  test('練習ごとの設定のキーは training:<練習の種類> になる', () => {
    expect(trainingSettingKey('interval')).toBe('training:interval')
    expect(trainingSettingKey('note')).toBe('training:note')
    expect(trainingSettingKey('chord')).toBe('training:chord')
    expect(trainingSettingKey('melody')).toBe('training:melody')
  })
})

describe('loadSetting / saveSetting', () => {
  test('保存されていないときは初期値を返す', async () => {
    expect(await loadSetting('training:interval', validateIntervalSettings)).toEqual(
      DEFAULT_INTERVAL_SETTINGS,
    )
  })

  test('保存した設定を読み出せる', async () => {
    const settings = {
      intervals: ['m2', 'P8'],
      directions: ['descending', 'harmonic'],
      range: 'wide',
      showNoteNames: false,
    }
    await saveSetting('training:interval', settings)
    expect(await loadSetting('training:interval', validateIntervalSettings)).toEqual(settings)
  })

  test('設定は training:<練習の種類> のキーで保存される', async () => {
    await saveSetting(trainingSettingKey('chord'), { a: 1 })
    expect(await database.settings.get('training:chord')).toEqual({
      key: 'training:chord',
      value: { a: 1 },
    })
  })

  test('同じキーに保存し直すと上書きされる', async () => {
    await saveSetting('training:interval', { intervals: ['m2', 'M2'] })
    await saveSetting('training:interval', { intervals: ['P4', 'P5'] })
    expect((await loadSetting('training:interval', validateIntervalSettings)).intervals).toEqual([
      'P4',
      'P5',
    ])
    expect(await database.settings.count()).toBe(1)
  })

  test('練習ごとの設定は互いに影響しない', async () => {
    await saveSetting('training:interval', { range: 'wide' })
    await saveSetting('training:note', { range: 'narrow' })
    expect((await loadSetting('training:interval', validateIntervalSettings)).range).toBe('wide')
  })

  test('保存されていない項目だけ初期値になり，他の項目は保存した値を使う', async () => {
    await saveSetting('training:interval', { range: 'narrow' })
    expect(await loadSetting('training:interval', validateIntervalSettings)).toEqual({
      ...DEFAULT_INTERVAL_SETTINGS,
      range: 'narrow',
    })
  })

  test('選択肢に無い値は，その項目だけ初期値に戻る', async () => {
    await saveSetting('training:interval', {
      intervals: ['m3', 'M6'],
      directions: ['ascending', 'harmonic'],
      range: 'huge',
    })
    expect(await loadSetting('training:interval', validateIntervalSettings)).toEqual({
      intervals: ['m3', 'M6'],
      directions: ['ascending', 'harmonic'],
      range: DEFAULT_INTERVAL_SETTINGS.range,
      showNoteNames: DEFAULT_INTERVAL_SETTINGS.showNoteNames,
    })
  })

  test('有効な音程が 2 つ未満のときは，出題する音程だけ初期値に戻る', async () => {
    await saveSetting('training:interval', {
      intervals: ['P5', 'X9'],
      directions: ['descending'],
      range: 'wide',
    })
    expect(await loadSetting('training:interval', validateIntervalSettings)).toEqual({
      intervals: DEFAULT_INTERVAL_SETTINGS.intervals,
      directions: ['descending'],
      range: 'wide',
      showNoteNames: DEFAULT_INTERVAL_SETTINGS.showNoteNames,
    })
  })

  test('保存した値がオブジェクトでないときは初期値を返す', async () => {
    await saveSetting('training:interval', 'broken')
    expect(await loadSetting('training:interval', validateIntervalSettings)).toEqual(
      DEFAULT_INTERVAL_SETTINGS,
    )
  })

  test('保存が無いときは検証関数に undefined を渡す', async () => {
    const received: unknown[] = []
    await loadSetting('training:melody', (value) => {
      received.push(value)
      return value
    })
    expect(received).toEqual([undefined])
  })

  test('読み込みに失敗したときは StorageError を投げ，元の例外を cause に持つ', async () => {
    const original = new Error('broken')
    vi.spyOn(database.settings, 'get').mockRejectedValue(original)
    await expect(loadSetting('app', (v) => v)).rejects.toMatchObject({
      name: 'StorageError',
      cause: original,
    })
  })

  test('保存に失敗したときは StorageError を投げる', async () => {
    vi.spyOn(database.settings, 'put').mockRejectedValue(new Error('broken'))
    await expect(saveSetting('app', {})).rejects.toBeInstanceOf(StorageError)
  })
})

describe('deleteSetting', () => {
  test('削除すると初期値に戻る', async () => {
    await saveSetting('training:interval', { range: 'wide' })
    await deleteSetting('training:interval')
    expect(await loadSetting('training:interval', validateIntervalSettings)).toEqual(
      DEFAULT_INTERVAL_SETTINGS,
    )
  })

  test('指定したキーの設定だけを削除する', async () => {
    await saveSetting('training:interval', { range: 'wide' })
    await saveSetting('app', { notation: 'letter', autoAdvance: false })
    await deleteSetting('training:interval')
    expect(await loadSetting('app', validateAppSettings)).toEqual({
      notation: 'letter',
      autoAdvance: false,
    })
  })

  test('保存されていないキーを削除してもエラーにならない', async () => {
    await expect(deleteSetting('training:note')).resolves.toBeUndefined()
  })

  test('削除に失敗したときは StorageError を投げる', async () => {
    vi.spyOn(database.settings, 'delete').mockRejectedValue(new Error('broken'))
    await expect(deleteSetting('app')).rejects.toBeInstanceOf(StorageError)
  })
})

describe('アプリの設定（app のキー）', () => {
  test('保存されていないときは初期値（ドレミ・自動で次へオン）を返す', async () => {
    expect(await loadSetting('app', validateAppSettings)).toEqual({
      notation: 'solfege',
      autoAdvance: true,
    })
    expect(await loadSetting('app', validateAppSettings)).toEqual(DEFAULT_APP_SETTINGS)
  })

  test('保存した設定を読み出せる', async () => {
    await saveSetting('app', { notation: 'letter', autoAdvance: false })
    expect(await loadSetting('app', validateAppSettings)).toEqual({
      notation: 'letter',
      autoAdvance: false,
    })
  })

  test('アプリの設定は app のキーで保存される', async () => {
    await saveSetting('app', { notation: 'letter', autoAdvance: true })
    expect(await database.settings.get('app')).toEqual({
      key: 'app',
      value: { notation: 'letter', autoAdvance: true },
    })
  })

  test('音名の表記が選択肢に無い値のときは，その項目だけ初期値に戻る', async () => {
    await saveSetting('app', { notation: 'german', autoAdvance: false })
    expect(await loadSetting('app', validateAppSettings)).toEqual({
      notation: 'solfege',
      autoAdvance: false,
    })
  })

  test('自動で次への値が真偽値でないときは，その項目だけ初期値に戻る', async () => {
    await saveSetting('app', { notation: 'letter', autoAdvance: 'no' })
    expect(await loadSetting('app', validateAppSettings)).toEqual({
      notation: 'letter',
      autoAdvance: true,
    })
  })

  test('保存した値が null のときは初期値を返す', async () => {
    await saveSetting('app', null)
    expect(await loadSetting('app', validateAppSettings)).toEqual(DEFAULT_APP_SETTINGS)
  })
})
