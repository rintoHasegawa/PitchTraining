import { beforeEach, describe, expect, test } from 'vitest'

import { addAnswer } from './answers.ts'
import { database, resetDatabaseForTest } from './database.ts'

beforeEach(async () => {
  await resetDatabaseForTest()
})

/** fake-indexeddb を直接開いて，保存されたデータベースの構造を確認する */
function openRaw(name: string): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(name)
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

describe('database', () => {
  test('データベース名は pitch-training である', async () => {
    await database.open()
    expect(database.name).toBe('pitch-training')
    const names = (await indexedDB.databases()).map((info) => info.name)
    expect(names).toContain('pitch-training')
  })

  test('answers と settings の 2 つの表を持つ', async () => {
    await database.open()
    database.close()
    const raw = await openRaw('pitch-training')
    try {
      expect([...raw.objectStoreNames].sort()).toEqual(['answers', 'settings'])
    } finally {
      raw.close()
    }
  })

  test('answers は自動採番の id を主キーにし，answeredAt・[training+answeredAt]・sessionId の索引を持つ', async () => {
    await database.open()
    database.close()
    const raw = await openRaw('pitch-training')
    try {
      const store = raw.transaction('answers', 'readonly').objectStore('answers')
      expect(store.keyPath).toBe('id')
      expect(store.autoIncrement).toBe(true)
      const indexes = [...store.indexNames].map((name) => store.index(name).keyPath)
      expect(indexes).toEqual(
        expect.arrayContaining(['answeredAt', ['training', 'answeredAt'], 'sessionId']),
      )
      expect(indexes).toHaveLength(3)
    } finally {
      raw.close()
    }
  })

  test('settings は key を主キーにする', async () => {
    await database.open()
    database.close()
    const raw = await openRaw('pitch-training')
    try {
      const store = raw.transaction('settings', 'readonly').objectStore('settings')
      expect(store.keyPath).toBe('key')
      expect(store.autoIncrement).toBe(false)
    } finally {
      raw.close()
    }
  })

  test('データベースを閉じて開き直しても記録が残る', async () => {
    await addAnswer({
      answeredAt: 1_000,
      sessionId: 's1',
      training: 'interval',
      questionKey: 'P5',
      answerKey: 'P5',
      correct: true,
      detail: {},
    })
    database.close()
    await database.open()
    expect(await database.answers.count()).toBe(1)
  })

  test('resetDatabaseForTest の後は記録と設定が空になる', async () => {
    await database.answers.add({
      answeredAt: 1_000,
      sessionId: 's1',
      training: 'note',
      questionKey: 'C',
      answerKey: 'C',
      correct: true,
      detail: {},
    } as never)
    await database.settings.put({ key: 'app', value: { notation: 'letter' } })
    await resetDatabaseForTest()
    expect(await database.answers.count()).toBe(0)
    expect(await database.settings.count()).toBe(0)
  })
})
