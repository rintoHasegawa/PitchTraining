import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'

import { loadAnswers } from '../../storage/answers.ts'
import { database, resetDatabaseForTest } from '../../storage/database.ts'
import { local } from '../../test/localTime.ts'
import { useAnswerRecorder } from './useAnswerRecorder.ts'

// 現在時刻: 2026 年 12 月 10 日 8:30（現地時刻）
const NOW = local(2026, 12, 10, 8, 30)

beforeEach(async () => {
  await resetDatabaseForTest()
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(NOW)
})

afterEach(async () => {
  vi.useRealTimers()
  vi.restoreAllMocks()
  await resetDatabaseForTest()
})

describe('useAnswerRecorder', () => {
  test('回答を日時と sessionId を付けて保存する', async () => {
    const { result } = renderHook(() => useAnswerRecorder('interval', 'session-1'))
    act(() => {
      result.current.record({ questionKey: 'M6', answerKey: 'm6', correct: false, detail: {} })
    })
    await vi.waitFor(async () => expect(await loadAnswers()).toHaveLength(1))
    expect(await loadAnswers()).toEqual([
      expect.objectContaining({
        answeredAt: NOW,
        sessionId: 'session-1',
        training: 'interval',
        questionKey: 'M6',
        answerKey: 'm6',
        correct: false,
      }),
    ])
    expect(result.current.hasSaveError).toBe(false)
  })

  test('この練習の回答を回答した順に持つ', () => {
    const { result } = renderHook(() => useAnswerRecorder('chord', 'session-1'))
    act(() => {
      result.current.record({ questionKey: 'min', answerKey: 'min', correct: true, detail: {} })
    })
    act(() => {
      result.current.record({ questionKey: 'maj', answerKey: 'min', correct: false, detail: {} })
    })
    expect(result.current.records.map((record) => record.questionKey)).toEqual(['min', 'maj'])
  })

  test('保存できなかったときも回答は持ち続け，保存できなかったことを返す', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const { result } = renderHook(() => useAnswerRecorder('note', 'session-1'))
    // 端末の環境による失敗の代わりに，データベースを閉じて保存を失敗させる
    database.close()
    act(() => {
      result.current.record({ questionKey: 'F#', answerKey: 'G', correct: false, detail: {} })
    })
    await vi.waitFor(() => expect(result.current.hasSaveError).toBe(true))
    // 結果画面の集計には保存できなかった回答も含める
    expect(result.current.records).toHaveLength(1)
    expect(result.current.records[0]).toMatchObject({ questionKey: 'F#', answerKey: 'G' })
  })

  test('保存できなかった後も，続けて回答できる', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const { result } = renderHook(() => useAnswerRecorder('note', 'session-1'))
    database.close()
    act(() => {
      result.current.record({ questionKey: 'F#', answerKey: 'G', correct: false, detail: {} })
    })
    await vi.waitFor(() => expect(result.current.hasSaveError).toBe(true))
    act(() => {
      result.current.record({ questionKey: 'C', answerKey: 'C', correct: true, detail: {} })
    })
    expect(result.current.records).toHaveLength(2)
  })
})
