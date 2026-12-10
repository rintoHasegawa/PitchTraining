// 期間ごとの集計（SPEC_03「成績の集計」: 今日・直近 7 日間・日ごとの推移）
// 日付の区切りは端末の現地時刻．Date のローカル時刻で計算するので，テストではタイムゾーン（TZ）を固定する

import type { AnswerRecord } from '../record.ts'
import { calculateAccuracy, type Accuracy } from './accuracy.ts'

/** 直近 7 日間（当日を含む） */
export const RECENT_DAYS = 7
/** 日ごとの正答率の推移を出す日数（当日を含む．SPEC_01「成績画面」） */
export const TREND_DAYS = 14

/** 1 日分の集計 */
export type DailyAccuracy = {
  readonly year: number
  /** 1〜12 */
  readonly month: number
  readonly day: number
  /** その日の現地時刻 0 時（UNIX 時刻・ミリ秒） */
  readonly startMs: number
  readonly accuracy: Accuracy
}

/**
 * now の日から daysAgo 日前の現地時刻 0 時を返す．
 * 夏時間の切り替えがある地域でも日付の区切りがずれないよう，24 時間の倍数ではなく日付で戻す
 */
function startOfLocalDayMs(now: number, daysAgo: number): number {
  const date = new Date(now)
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() - daysAgo).getTime()
}

function isInRange(record: AnswerRecord, startMs: number, endMs: number): boolean {
  return record.answeredAt >= startMs && record.answeredAt < endMs
}

function assertValidNow(now: number): void {
  if (!Number.isFinite(now)) {
    throw new Error(`現在時刻が不正です: ${now}`)
  }
}

/**
 * 当日を含む直近 days 日間の回答記録を返す．
 * 範囲は「days - 1 日前の 0 時」以上「翌日の 0 時」未満（端末の時計が戻った等で未来の記録があっても当日分に含めない）
 */
export function filterRecentDays(
  records: readonly AnswerRecord[],
  now: number,
  days: number,
): AnswerRecord[] {
  assertValidNow(now)
  if (!Number.isInteger(days) || days < 1) {
    throw new Error(`日数は 1 以上の整数で指定してください: ${days}`)
  }
  const startMs = startOfLocalDayMs(now, days - 1)
  const endMs = startOfLocalDayMs(now, -1)
  return records.filter((record) => isInRange(record, startMs, endMs))
}

/** 今日（現地時刻の当日 0 時以降）の回答数．ホーム画面の上部に表示する */
export function countTodayAnswers(records: readonly AnswerRecord[], now: number): number {
  return filterRecentDays(records, now, 1).length
}

/** 直近 7 日間（当日を含む）の回答数・正答率 */
export function calculateRecentAccuracy(records: readonly AnswerRecord[], now: number): Accuracy {
  return calculateAccuracy(filterRecentDays(records, now, RECENT_DAYS))
}

/** 日ごとの正答率の推移（古い日から順に TREND_DAYS 要素．回答の無い日も rate: null で含める） */
export function calculateDailyTrend(
  records: readonly AnswerRecord[],
  now: number,
): DailyAccuracy[] {
  assertValidNow(now)
  const trend: DailyAccuracy[] = []
  for (let daysAgo = TREND_DAYS - 1; daysAgo >= 0; daysAgo--) {
    const startMs = startOfLocalDayMs(now, daysAgo)
    const endMs = startOfLocalDayMs(now, daysAgo - 1)
    const start = new Date(startMs)
    trend.push({
      year: start.getFullYear(),
      month: start.getMonth() + 1,
      day: start.getDate(),
      startMs,
      accuracy: calculateAccuracy(records.filter((record) => isInRange(record, startMs, endMs))),
    })
  }
  return trend
}
