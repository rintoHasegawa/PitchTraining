import { useState } from 'react'

import type { NoteNotation } from '../../../quiz/music/note.ts'
import { TRAINING_NAMES, TRAININGS } from '../../../quiz/record.ts'
import type { AnswerRecord, Training } from '../../../quiz/record.ts'
import { calculateAccuracy } from '../../../quiz/stats/accuracy.ts'
import type { Accuracy } from '../../../quiz/stats/accuracy.ts'
import { calculateDailyTrend, calculateRecentAccuracy } from '../../../quiz/stats/period.ts'
import { calculateQuestionKeyStats } from '../../../quiz/stats/questionKey.ts'
import { formatAnswerKey, formatQuestionKey } from '../../components/answerKeyLabels.ts'
import { formatRate } from '../../components/formatRate.ts'
import { ErrorNotice } from '../../components/ErrorNotice.tsx'
import { ScreenHeader } from '../../components/ScreenHeader.tsx'
import { useTrainingRecords } from './useTrainingRecords.ts'

import styles from './RecordsScreen.module.css'

type AccuracyCardProps = {
  readonly label: string
  readonly accuracy: Accuracy
}

function AccuracyCard({ label, accuracy }: AccuracyCardProps) {
  return (
    <div className={styles.accuracyCard}>
      <h3 className={styles.accuracyLabel}>{label}</h3>
      <p className={styles.accuracyRate}>{formatRate(accuracy.rate)}</p>
      <p className={styles.accuracyCount}>{accuracy.answeredCount} 問</p>
    </div>
  )
}

type TrainingStatsProps = {
  readonly training: Training
  readonly records: readonly AnswerRecord[]
  readonly now: number
  readonly notation: NoteNotation
}

/** 1 つの練習の成績（SPEC_01「成績画面」の「表示するもの」） */
function TrainingStats({ training, records, now, notation }: TrainingStatsProps) {
  if (records.length === 0) {
    return <p className={styles.message}>まだ記録がありません</p>
  }
  const trend = calculateDailyTrend(records, now)
  const questionKeyStats = calculateQuestionKeyStats(records)

  return (
    <>
      <section className={styles.accuracyCards} aria-label="正答率">
        <AccuracyCard label="累計" accuracy={calculateAccuracy(records)} />
        <AccuracyCard label="直近 7 日" accuracy={calculateRecentAccuracy(records, now)} />
      </section>

      <section aria-labelledby="records-trend-heading">
        <h2 id="records-trend-heading" className={styles.heading}>
          日ごとの正答率（直近 14 日）
        </h2>
        <ol className={styles.trend}>
          {trend.map((day) => (
            <li key={day.startMs} className={styles.trendRow}>
              <span className={styles.trendDate}>
                {day.month}/{day.day}
              </span>
              <span className={styles.trendBar} aria-hidden="true">
                {day.accuracy.rate !== null && (
                  // 棒の長さは正答率で決まるため，ここだけインラインの style を使う
                  <span
                    className={styles.trendBarFill}
                    style={{ width: `${day.accuracy.rate * 100}%` }}
                  />
                )}
              </span>
              <span className={styles.trendRate}>
                {formatRate(day.accuracy.rate)}
                {day.accuracy.answeredCount > 0 && (
                  <span className={styles.trendCount}>（{day.accuracy.answeredCount} 問）</span>
                )}
              </span>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="records-keys-heading">
        <h2 id="records-keys-heading" className={styles.heading}>
          問題の種類ごとの正答率
        </h2>
        <p className={styles.note}>正答率の低い順．5 回未満の種類は「—」です</p>
        <ul className={styles.keyList}>
          {questionKeyStats.map((stats) => (
            <li key={stats.questionKey} className={styles.keyRow}>
              <span>
                {formatQuestionKey(training, stats.questionKey, notation)}: {formatRate(stats.rate)}
                {stats.confusedWith !== null && (
                  <span className={styles.confused}>
                    （{formatAnswerKey(training, stats.confusedWith, notation)}と混同）
                  </span>
                )}
              </span>
              <span className={styles.keyCount}>{stats.answeredCount} 回</span>
            </li>
          ))}
        </ul>
      </section>
    </>
  )
}

type TrainingPanelProps = {
  readonly training: Training
}

function TrainingPanel({ training }: TrainingPanelProps) {
  const data = useTrainingRecords(training)
  switch (data.status) {
    case 'loading':
      return <p className={styles.message}>読み込み中…</p>
    case 'failed':
      return (
        <ErrorNotice
          message="記録を読み込めませんでした"
          hint="アプリを再読み込みしてから，もう一度開いてください"
        />
      )
    case 'loaded':
      return (
        <TrainingStats
          training={training}
          records={data.records}
          now={data.now}
          notation={data.notation}
        />
      )
  }
}

type RecordsScreenProps = {
  readonly onBack: () => void
}

/** 成績画面（SPEC_01「成績画面」）．練習の種類をタブで切り替える */
export function RecordsScreen({ onBack }: RecordsScreenProps) {
  const [training, setTraining] = useState<Training>('interval')

  return (
    <main className={styles.screen}>
      <ScreenHeader title="成績" onBack={onBack} />

      <div className={styles.tabs} role="tablist" aria-label="練習の種類">
        {TRAININGS.map((candidate) => (
          <button
            key={candidate}
            type="button"
            role="tab"
            id={`records-tab-${candidate}`}
            aria-selected={candidate === training}
            aria-controls="records-panel"
            className={styles.tab}
            onClick={() => setTraining(candidate)}
          >
            {TRAINING_NAMES[candidate]}
          </button>
        ))}
      </div>

      <div
        id="records-panel"
        role="tabpanel"
        aria-labelledby={`records-tab-${training}`}
        className={styles.panel}
      >
        <TrainingPanel training={training} />
      </div>
    </main>
  )
}
