import { describe, expect, test } from 'vitest'
import type { AnswerRecord } from '../record.ts'
import {
  RECENT_DAYS,
  TREND_DAYS,
  calculateDailyTrend,
  calculateRecentAccuracy,
  countTodayAnswers,
  filterRecentDays,
} from './period.ts'

// 日時はすべて端末の現地時刻で組み立てる（どのタイムゾーンで実行しても同じ意味になる）
function local(year: number, month: number, day: number, hour = 0, minute = 0, ms = 0): number {
  return new Date(year, month - 1, day, hour, minute, 0, ms).getTime()
}

function record(answeredAt: number, correct = true): AnswerRecord {
  return {
    answeredAt,
    sessionId: 's1',
    training: 'interval',
    questionKey: 'P5',
    answerKey: correct ? 'P5' : 'P4',
    correct,
    detail: {},
  }
}

// 現在時刻: 2026 年 12 月 10 日 8:30（現地時刻）
const NOW = local(2026, 12, 10, 8, 30)

describe('定数', () => {
  test('直近は 7 日間，推移は 14 日間', () => {
    expect(RECENT_DAYS).toBe(7)
    expect(TREND_DAYS).toBe(14)
  })
})

describe('countTodayAnswers', () => {
  test('当日 0 時ちょうどの回答は今日に入る', () => {
    expect(countTodayAnswers([record(local(2026, 12, 10, 0, 0))], NOW)).toBe(1)
  })

  test('前日 23:59:59.999 の回答は今日に入らない', () => {
    expect(countTodayAnswers([record(local(2026, 12, 10, 0, 0) - 1)], NOW)).toBe(0)
  })

  test('当日の回答を正誤に関係なく数える', () => {
    const records = [
      record(local(2026, 12, 10, 0, 1)),
      record(local(2026, 12, 10, 7, 0), false),
      record(local(2026, 12, 10, 8, 30)),
      record(local(2026, 12, 9, 23, 0)),
      record(local(2026, 12, 3, 12, 0)),
    ]
    expect(countTodayAnswers(records, NOW)).toBe(3)
  })

  test('現在時刻が 23:59 でも当日 0 時以降の回答を数える', () => {
    const now = local(2026, 12, 10, 23, 59)
    const records = [record(local(2026, 12, 10, 0, 0)), record(local(2026, 12, 10, 23, 58))]
    expect(countTodayAnswers(records, now)).toBe(2)
  })

  test('翌日 0 時以降（端末の時計が戻った等の未来の記録）は今日に入らない', () => {
    expect(countTodayAnswers([record(local(2026, 12, 11, 0, 0))], NOW)).toBe(0)
  })

  test('回答が無ければ 0', () => {
    expect(countTodayAnswers([], NOW)).toBe(0)
  })

  test('月の変わり目でも当日 0 時で区切る', () => {
    const now = local(2027, 1, 1, 0, 5)
    const records = [record(local(2026, 12, 31, 23, 59)), record(local(2027, 1, 1, 0, 0))]
    expect(countTodayAnswers(records, now)).toBe(1)
  })

  test('不正な現在時刻は例外になる', () => {
    expect(() => countTodayAnswers([], Number.NaN)).toThrow()
    expect(() => countTodayAnswers([], Number.POSITIVE_INFINITY)).toThrow()
  })
})

describe('calculateRecentAccuracy', () => {
  test('6 日前の 0 時ちょうどの回答は直近 7 日間に入る', () => {
    expect(calculateRecentAccuracy([record(local(2026, 12, 4, 0, 0))], NOW).answeredCount).toBe(1)
  })

  test('7 日前の 23:59:59.999 の回答は直近 7 日間に入らない', () => {
    expect(calculateRecentAccuracy([record(local(2026, 12, 4, 0, 0) - 1)], NOW).answeredCount).toBe(
      0,
    )
  })

  test('当日の回答も直近 7 日間に入る', () => {
    expect(calculateRecentAccuracy([record(local(2026, 12, 10, 8, 0))], NOW).answeredCount).toBe(1)
  })

  test('期間内の回答だけで正答率を計算する', () => {
    const records = [
      record(local(2026, 12, 10, 8, 0), true),
      record(local(2026, 12, 7, 12, 0), false),
      record(local(2026, 12, 4, 0, 0), true),
      record(local(2026, 12, 4, 0, 0), false),
      // 期間外（7 日前）: 正答率に影響しない
      record(local(2026, 12, 3, 12, 0), false),
      record(local(2026, 12, 3, 23, 59), false),
    ]
    expect(calculateRecentAccuracy(records, NOW)).toEqual({
      answeredCount: 4,
      correctCount: 2,
      rate: 0.5,
    })
  })

  test('期間内に回答が無ければ正答率は null', () => {
    expect(calculateRecentAccuracy([record(local(2026, 11, 1, 12, 0))], NOW)).toEqual({
      answeredCount: 0,
      correctCount: 0,
      rate: null,
    })
  })

  test('未来の記録は含めない', () => {
    expect(calculateRecentAccuracy([record(local(2026, 12, 11, 0, 0))], NOW).answeredCount).toBe(0)
  })

  test('月をまたぐ 7 日間も日付で区切る', () => {
    const now = local(2027, 3, 2, 9, 0)
    // 当日を含む 7 日間は 2/24〜3/2（2027 年はうるう年ではない）
    const records = [record(local(2027, 2, 24, 0, 0)), record(local(2027, 2, 23, 23, 59))]
    expect(calculateRecentAccuracy(records, now).answeredCount).toBe(1)
  })

  test('不正な現在時刻は例外になる', () => {
    expect(() => calculateRecentAccuracy([], Number.NaN)).toThrow()
  })
})

describe('filterRecentDays', () => {
  test('指定した日数（当日を含む）の範囲の記録だけを返す', () => {
    const inRange = record(local(2026, 12, 8, 0, 0))
    const outOfRange = record(local(2026, 12, 7, 23, 59))
    expect(filterRecentDays([inRange, outOfRange], NOW, 3)).toEqual([inRange])
  })

  test('日数 1 は当日だけ', () => {
    const today = record(local(2026, 12, 10, 0, 0))
    const yesterday = record(local(2026, 12, 9, 23, 59))
    expect(filterRecentDays([today, yesterday], NOW, 1)).toEqual([today])
  })

  test.each([0, -1, 1.5, Number.NaN])('日数 %s は例外になる', (days) => {
    expect(() => filterRecentDays([], NOW, days)).toThrow()
  })

  test('不正な現在時刻は例外になる', () => {
    expect(() => filterRecentDays([], Number.NaN, 7)).toThrow()
  })
})

describe('calculateDailyTrend', () => {
  test('常に 14 日分を古い日から順に返し，最後が当日になる', () => {
    const trend = calculateDailyTrend([], NOW)
    expect(trend).toHaveLength(14)
    expect(trend[0]).toMatchObject({ year: 2026, month: 11, day: 27 })
    expect(trend[13]).toMatchObject({ year: 2026, month: 12, day: 10 })
  })

  test('各日の開始時刻はその日の現地時刻 0 時', () => {
    const trend = calculateDailyTrend([], NOW)
    expect(trend[0]?.startMs).toBe(local(2026, 11, 27))
    expect(trend[13]?.startMs).toBe(local(2026, 12, 10))
    for (const entry of trend) {
      expect(entry.startMs).toBe(local(entry.year, entry.month, entry.day))
    }
  })

  test('日付は連続していて抜けが無い', () => {
    const trend = calculateDailyTrend([], NOW)
    for (let i = 1; i < trend.length; i++) {
      const prev = trend[i - 1]!
      const expected = new Date(prev.year, prev.month - 1, prev.day + 1)
      expect(trend[i]).toMatchObject({
        year: expected.getFullYear(),
        month: expected.getMonth() + 1,
        day: expected.getDate(),
      })
    }
  })

  test('回答の無い日も含め，正答率は null になる', () => {
    const trend = calculateDailyTrend([], NOW)
    for (const entry of trend) {
      expect(entry.accuracy).toEqual({ answeredCount: 0, correctCount: 0, rate: null })
    }
  })

  test('回答を日ごとに分けて正答率を計算する', () => {
    const records = [
      record(local(2026, 12, 10, 0, 0), true),
      record(local(2026, 12, 10, 8, 0), false),
      record(local(2026, 12, 9, 23, 59), true),
      record(local(2026, 11, 27, 0, 0), false),
    ]
    const trend = calculateDailyTrend(records, NOW)
    expect(trend[13]?.accuracy).toEqual({ answeredCount: 2, correctCount: 1, rate: 0.5 })
    expect(trend[12]?.accuracy).toEqual({ answeredCount: 1, correctCount: 1, rate: 1 })
    expect(trend[0]?.accuracy).toEqual({ answeredCount: 1, correctCount: 0, rate: 0 })
    expect(trend.slice(1, 12).every((entry) => entry.accuracy.rate === null)).toBe(true)
  })

  test('14 日より前と未来の記録は含めない', () => {
    const records = [record(local(2026, 11, 27, 0, 0) - 1), record(local(2026, 12, 11, 0, 0))]
    const trend = calculateDailyTrend(records, NOW)
    expect(trend.reduce((sum, entry) => sum + entry.accuracy.answeredCount, 0)).toBe(0)
  })

  test('年をまたぐ期間でも年・月・日を正しく返す', () => {
    const trend = calculateDailyTrend([], local(2027, 1, 3, 12, 0))
    expect(trend[0]).toMatchObject({ year: 2026, month: 12, day: 21 })
    expect(trend[10]).toMatchObject({ year: 2026, month: 12, day: 31 })
    expect(trend[11]).toMatchObject({ year: 2027, month: 1, day: 1 })
    expect(trend[13]).toMatchObject({ year: 2027, month: 1, day: 3 })
  })

  test('うるう年の 2 月 29 日を含む', () => {
    const trend = calculateDailyTrend([], local(2028, 3, 1, 12, 0))
    expect(trend[12]).toMatchObject({ year: 2028, month: 2, day: 29 })
  })

  test('不正な現在時刻は例外になる', () => {
    expect(() => calculateDailyTrend([], Number.NaN)).toThrow()
  })
})

// 夏時間の切り替えがある地域（例: TZ=America/New_York では 2026-03-08 に 23 時間，2026-11-01 に 25 時間の日がある）でも
// 日付で区切ることを確認する．夏時間の無いタイムゾーンでは通常の日付の確認になる
describe('夏時間の切り替えを含む期間', () => {
  test('切り替え日をまたいでも直近 7 日間の始まりは 6 日前の 0 時', () => {
    const now = local(2026, 3, 10, 0, 30)
    const records = [record(local(2026, 3, 4, 0, 0)), record(local(2026, 3, 4, 0, 0) - 1)]
    expect(calculateRecentAccuracy(records, now).answeredCount).toBe(1)
  })

  test('切り替え日をまたいでも推移の各日は現地時刻 0 時から始まる', () => {
    const trend = calculateDailyTrend([], local(2026, 11, 5, 23, 30))
    for (const entry of trend) {
      expect(entry.startMs).toBe(local(entry.year, entry.month, entry.day))
    }
    expect(trend[13]).toMatchObject({ year: 2026, month: 11, day: 5 })
  })

  test('切り替え日の 23 時台の回答もその日に数える', () => {
    const now = local(2026, 3, 8, 23, 50)
    expect(countTodayAnswers([record(local(2026, 3, 8, 23, 30))], now)).toBe(1)
    const fallNow = local(2026, 11, 1, 23, 50)
    expect(
      countTodayAnswers(
        [record(local(2026, 11, 1, 23, 30)), record(local(2026, 11, 1, 0, 0) - 1)],
        fallNow,
      ),
    ).toBe(1)
  })
})
