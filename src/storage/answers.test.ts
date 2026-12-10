import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'

import type { AnswerRecord } from '../quiz/record.ts'
import { addAnswer, deleteAllAnswers, loadAnswers } from './answers.ts'
import { database, resetDatabaseForTest } from './database.ts'
import { StorageError } from './errors.ts'

beforeEach(async () => {
  await resetDatabaseForTest()
})

afterEach(() => {
  vi.restoreAllMocks()
})

function makeRecord(overrides: Partial<AnswerRecord> = {}): AnswerRecord {
  return {
    answeredAt: 1_700_000_000_000,
    sessionId: 'session-1',
    training: 'interval',
    questionKey: 'P5',
    answerKey: 'P5',
    correct: true,
    detail: { firstMidi: 60, direction: 'ascending' },
    ...overrides,
  }
}

describe('addAnswer', () => {
  test('追加した記録を全項目そのまま読み出せる', async () => {
    const record = makeRecord({
      training: 'melody',
      questionKey: 'len4',
      answerKey: 'C4,D4,E4,G4',
      correct: false,
      detail: { answer: [60, 62, 64, 65], showFirstNote: true },
    })
    const id = await addAnswer(record)
    expect(await loadAnswers()).toEqual([{ ...record, id }])
  })

  test('id は自動で採番され，追加ごとに異なる', async () => {
    const first = await addAnswer(makeRecord())
    const second = await addAnswer(makeRecord())
    expect(typeof first).toBe('number')
    expect(second).not.toBe(first)
    expect(second).toBeGreaterThan(first)
  })

  test('同じ内容の回答でも 1 回ごとに 1 件追加される', async () => {
    await addAnswer(makeRecord())
    await addAnswer(makeRecord())
    await addAnswer(makeRecord())
    expect(await loadAnswers()).toHaveLength(3)
  })

  test('記録に余分な項目があっても保存しない', async () => {
    const id = await addAnswer({ ...makeRecord(), extra: 'x' } as AnswerRecord)
    const row = await database.answers.get(id)
    expect(row).not.toHaveProperty('extra')
  })

  test('保存に失敗したときは StorageError を投げ，元の例外を cause に持つ', async () => {
    const original = new Error('QuotaExceededError')
    vi.spyOn(database.answers, 'add').mockRejectedValue(original)
    const promise = addAnswer(makeRecord())
    await expect(promise).rejects.toBeInstanceOf(StorageError)
    await expect(promise).rejects.toMatchObject({ name: 'StorageError', cause: original })
  })
})

describe('loadAnswers', () => {
  test('記録が無いときは空の配列を返す', async () => {
    expect(await loadAnswers()).toEqual([])
  })

  test('追加した順ではなく回答した日時の古い順に返す', async () => {
    await addAnswer(makeRecord({ answeredAt: 3_000, questionKey: 'c' }))
    await addAnswer(makeRecord({ answeredAt: 1_000, questionKey: 'a' }))
    await addAnswer(makeRecord({ answeredAt: 2_000, questionKey: 'b' }))
    const keys = (await loadAnswers()).map((r) => r.questionKey)
    expect(keys).toEqual(['a', 'b', 'c'])
  })

  test('since を指定すると，その日時以降の記録だけを返す（境界の日時を含む）', async () => {
    await addAnswer(makeRecord({ answeredAt: 999 }))
    await addAnswer(makeRecord({ answeredAt: 1_000 }))
    await addAnswer(makeRecord({ answeredAt: 1_001 }))
    const times = (await loadAnswers({ since: 1_000 })).map((r) => r.answeredAt)
    expect(times).toEqual([1_000, 1_001])
  })

  test('training を指定すると，その練習の記録だけを日時の古い順に返す', async () => {
    await addAnswer(makeRecord({ training: 'note', answeredAt: 5 }))
    await addAnswer(makeRecord({ training: 'interval', answeredAt: 3 }))
    await addAnswer(makeRecord({ training: 'chord', answeredAt: 1 }))
    await addAnswer(makeRecord({ training: 'interval', answeredAt: 2 }))
    const rows = await loadAnswers({ training: 'interval' })
    expect(rows.map((r) => [r.training, r.answeredAt])).toEqual([
      ['interval', 2],
      ['interval', 3],
    ])
  })

  test('since と training を両方指定すると，両方の条件に合う記録だけを返す（境界を含む）', async () => {
    await addAnswer(makeRecord({ training: 'chord', answeredAt: 99 }))
    await addAnswer(makeRecord({ training: 'chord', answeredAt: 100 }))
    await addAnswer(makeRecord({ training: 'chord', answeredAt: 200 }))
    await addAnswer(makeRecord({ training: 'note', answeredAt: 150 }))
    const rows = await loadAnswers({ since: 100, training: 'chord' })
    expect(rows.map((r) => r.answeredAt)).toEqual([100, 200])
    expect(rows.every((r) => r.training === 'chord')).toBe(true)
  })

  test('since より後の記録が無いときは空の配列を返す', async () => {
    await addAnswer(makeRecord({ answeredAt: 1_000 }))
    expect(await loadAnswers({ since: 1_001 })).toEqual([])
    expect(await loadAnswers({ since: 1_001, training: 'interval' })).toEqual([])
  })

  test('不正な行（項目の欠け・型の違い・未知の練習の種類）は除外して返す', async () => {
    const valid = makeRecord({ answeredAt: 10 })
    await addAnswer(valid)
    const base = { ...makeRecord(), answeredAt: 20 }
    const invalidRows: unknown[] = [
      { ...base, correct: 'yes' },
      { ...base, training: 'rhythm' },
      { ...base, questionKey: 5 },
      { ...base, answerKey: undefined },
      { ...base, sessionId: 1 },
      { ...base, detail: null },
      { ...base, detail: [1, 2] },
      { ...base, answeredAt: '20' },
    ]
    for (const row of invalidRows) {
      await database.answers.add(row as never)
    }
    const rows = await loadAnswers()
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject(valid)
  })

  test('training を指定したときも不正な行は除外する', async () => {
    await addAnswer(makeRecord({ training: 'note', answeredAt: 10 }))
    await database.answers.add({
      ...makeRecord({ training: 'note' }),
      answeredAt: 20,
      correct: 1,
    } as never)
    const rows = await loadAnswers({ training: 'note' })
    expect(rows.map((r) => r.answeredAt)).toEqual([10])
  })

  test('読み込みに失敗したときは StorageError を投げる', async () => {
    const original = new Error('broken')
    vi.spyOn(database.answers, 'where').mockImplementation(() => {
      throw original
    })
    await expect(loadAnswers()).rejects.toMatchObject({ name: 'StorageError', cause: original })
  })
})

describe('deleteAllAnswers', () => {
  test('すべての練習の記録を削除する', async () => {
    await addAnswer(makeRecord({ training: 'interval' }))
    await addAnswer(makeRecord({ training: 'melody' }))
    await deleteAllAnswers()
    expect(await loadAnswers()).toEqual([])
  })

  test('記録を削除しても設定は残る', async () => {
    await database.settings.put({ key: 'app', value: { notation: 'letter', autoAdvance: false } })
    await addAnswer(makeRecord())
    await deleteAllAnswers()
    expect(await database.settings.get('app')).toEqual({
      key: 'app',
      value: { notation: 'letter', autoAdvance: false },
    })
  })

  test('削除に失敗したときは StorageError を投げる', async () => {
    vi.spyOn(database.answers, 'clear').mockRejectedValue(new Error('broken'))
    await expect(deleteAllAnswers()).rejects.toBeInstanceOf(StorageError)
  })
})
