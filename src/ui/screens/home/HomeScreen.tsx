import { useEffect, useRef, useState } from 'react'

import { startAudio } from '../../../audio/player.ts'
import { TRAINING_NAMES, TRAININGS } from '../../../quiz/record.ts'
import type { Training } from '../../../quiz/record.ts'
import { formatRate } from '../../components/formatRate.ts'
import { AudioStartNotice } from '../../components/AudioStartNotice.tsx'
import { ErrorNotice } from '../../components/ErrorNotice.tsx'
import type { SampleLoadStatus } from '../../hooks/useSampleLoader.ts'
import { useHomeOverview } from './useHomeOverview.ts'

import styles from './HomeScreen.module.css'

type HomeScreenProps = {
  readonly sampleStatus: SampleLoadStatus
  /** 練習を始められる種類（まだ作っていない練習は「準備中」にする） */
  readonly availableTrainings: readonly Training[]
  readonly onRetryLoad: () => void
  /** 音声を開始できた後に呼ぶ */
  readonly onStartPractice: (training: Training) => void
  /** カードの歯車ボタン（練習の設定画面） */
  readonly onOpenTrainingSettings: (training: Training) => void
  /** 下部の「成績」 */
  readonly onOpenRecords: () => void
  /** 下部の「設定」（アプリの設定画面） */
  readonly onOpenAppSettings: () => void
}

export function HomeScreen({
  sampleStatus,
  availableTrainings,
  onRetryLoad,
  onStartPractice,
  onOpenTrainingSettings,
  onOpenRecords,
  onOpenAppSettings,
}: HomeScreenProps) {
  const overview = useHomeOverview()
  // 音声を開始できなかったときに，開始しようとした練習を覚えておく（有効にした後にそのまま始めるため）
  const [blockedTraining, setBlockedTraining] = useState<Training | null>(null)
  // 音声の開始は iOS で最大 2 秒ほど待つことがある．待つ間に別の画面へ移っていたら練習を始めない
  const isMountedRef = useRef(false)
  useEffect(() => {
    isMountedRef.current = true
    return () => {
      isMountedRef.current = false
    }
  }, [])

  function startIfMounted(training: Training) {
    if (isMountedRef.current) onStartPractice(training)
  }

  function handleSelect(training: Training) {
    setBlockedTraining(null)
    // SPEC_01「ホーム画面」: カードのタップが音声の有効化を兼ねる．iOS ではタップの処理の中で呼ぶ必要がある
    startAudio().then(
      () => startIfMounted(training),
      (error: unknown) => {
        console.error('音声を開始できませんでした', error)
        setBlockedTraining(training)
      },
    )
  }

  return (
    <main className={styles.screen}>
      <h1 className={styles.title}>PitchTraining</h1>
      <p className={styles.today}>
        今日の回答数{' '}
        <span className={styles.todayCount}>
          {overview.todayCount === undefined ? '—' : `${overview.todayCount} 問`}
        </span>
      </p>

      {overview.hasLoadError && (
        <ErrorNotice
          message="記録を読み込めませんでした"
          hint="練習はできます．成績を表示するには，アプリを再読み込みしてください"
        />
      )}

      {sampleStatus === 'failed' && (
        <div className={styles.error} role="alert">
          <p className={styles.errorMessage}>音の読み込みに失敗しました</p>
          <button type="button" className={styles.retryButton} onClick={onRetryLoad}>
            再読み込み
          </button>
        </div>
      )}
      {blockedTraining !== null && (
        <AudioStartNotice onStarted={() => startIfMounted(blockedTraining)} />
      )}

      <ul className={styles.cards}>
        {TRAININGS.map((training) => {
          // SPEC_01「起動と更新」: 音源の読み込みが終わるまで練習のカードは「準備中」で押せない
          const isReady = sampleStatus === 'ready' && availableTrainings.includes(training)
          const summary = overview.summaries?.[training]
          const recentRate = overview.recentRates?.[training]
          return (
            <li
              key={training}
              className={isReady ? styles.card : `${styles.card} ${styles.cardDisabled}`}
            >
              <div className={styles.cardBody}>
                <button
                  type="button"
                  className={styles.startButton}
                  disabled={!isReady}
                  onClick={() => handleSelect(training)}
                >
                  {TRAINING_NAMES[training]}
                  {!isReady && (
                    <>
                      {' '}
                      <span className={styles.cardStatus}>準備中</span>
                    </>
                  )}
                </button>
                {summary !== undefined && summary !== null && (
                  <p className={styles.cardInfo}>{summary}</p>
                )}
                <p className={styles.cardInfo}>
                  直近 7 日 {recentRate === undefined ? '—' : formatRate(recentRate)}
                </p>
              </div>
              <button
                type="button"
                className={styles.gearButton}
                onClick={() => onOpenTrainingSettings(training)}
              >
                <span aria-hidden="true">⚙</span>
                <span className={styles.visuallyHidden}>{TRAINING_NAMES[training]}の設定</span>
              </button>
            </li>
          )
        })}
      </ul>

      <nav className={styles.footer}>
        <button type="button" className={styles.footerButton} onClick={onOpenRecords}>
          成績
        </button>
        <button type="button" className={styles.footerButton} onClick={onOpenAppSettings}>
          設定
        </button>
      </nav>
    </main>
  )
}
