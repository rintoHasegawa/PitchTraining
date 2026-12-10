import { useEffect, useState } from 'react'

import { TRAININGS } from '../../../quiz/record.ts'
import type { Training } from '../../../quiz/record.ts'
import { filterByTraining } from '../../../quiz/stats/accuracy.ts'
import {
  RECENT_DAYS,
  calculateRecentAccuracy,
  countTodayAnswers,
} from '../../../quiz/stats/period.ts'
import { loadAnswers } from '../../../storage/answers.ts'
import { loadTrainingSummary } from './trainingSummary.ts'

const DAY_MS = 24 * 60 * 60 * 1000

/** ホームに出す記録と設定の要約．読み込み中の項目は undefined */
export type HomeOverview = {
  readonly todayCount?: number
  /** 練習ごとの直近 7 日間の正答率（回答が無ければ null） */
  readonly recentRates?: Readonly<Record<Training, number | null>>
  /** 練習ごとの出題範囲の要約（要約をまだ作っていない練習は null） */
  readonly summaries?: Readonly<Record<Training, string | null>>
  readonly hasLoadError: boolean
}

function mapTrainings<T>(toValue: (training: Training) => T): Record<Training, T> {
  return {
    interval: toValue('interval'),
    note: toValue('note'),
    chord: toValue('chord'),
    melody: toValue('melody'),
  }
}

/** ホームを開くたびに，今日の回答数・直近 7 日間の正答率・出題範囲の要約を読み込む */
export function useHomeOverview(): HomeOverview {
  const [overview, setOverview] = useState<HomeOverview>({ hasLoadError: false })

  useEffect(() => {
    let isActive = true
    const now = Date.now()
    // 直近 7 日間より前の記録は使わないので読まない．夏時間で 1 日が 24 時間でない日があるため 1 日分余分に読む
    loadAnswers({ since: now - (RECENT_DAYS + 1) * DAY_MS }).then(
      (records) => {
        if (!isActive) return
        setOverview((current) => ({
          ...current,
          todayCount: countTodayAnswers(records, now),
          recentRates: mapTrainings(
            (training) => calculateRecentAccuracy(filterByTraining(records, training), now).rate,
          ),
        }))
      },
      (error: unknown) => {
        console.error('回答記録を読み込めませんでした', error)
        if (isActive) setOverview((current) => ({ ...current, hasLoadError: true }))
      },
    )
    void Promise.all(TRAININGS.map(loadTrainingSummary)).then((summaries) => {
      if (!isActive) return
      setOverview((current) => ({
        ...current,
        summaries: mapTrainings((training) => summaries[TRAININGS.indexOf(training)]),
      }))
    })
    return () => {
      isActive = false
    }
  }, [])

  return overview
}
