import { useState } from 'react'

import { startAudio } from '../../../audio/player.ts'
import { TRAINING_NAMES, TRAININGS } from '../../../quiz/record.ts'
import type { Training } from '../../../quiz/record.ts'
import { AudioStartNotice } from '../../components/AudioStartNotice.tsx'
import type { SampleLoadStatus } from '../../hooks/useSampleLoader.ts'

import styles from './HomeScreen.module.css'

type HomeScreenProps = {
  readonly sampleStatus: SampleLoadStatus
  /** 練習を始められる種類（まだ作っていない練習は「準備中」にする） */
  readonly availableTrainings: readonly Training[]
  readonly onRetryLoad: () => void
  /** 音声を開始できた後に呼ぶ */
  readonly onStartPractice: (training: Training) => void
}

export function HomeScreen({
  sampleStatus,
  availableTrainings,
  onRetryLoad,
  onStartPractice,
}: HomeScreenProps) {
  // 音声を開始できなかったときに，開始しようとした練習を覚えておく（有効にした後にそのまま始めるため）
  const [blockedTraining, setBlockedTraining] = useState<Training | null>(null)

  function handleSelect(training: Training) {
    setBlockedTraining(null)
    // SPEC_01「ホーム画面」: カードのタップが音声の有効化を兼ねる．iOS ではタップの処理の中で呼ぶ必要がある
    startAudio().then(
      () => onStartPractice(training),
      (error: unknown) => {
        console.error('音声を開始できませんでした', error)
        setBlockedTraining(training)
      },
    )
  }

  return (
    <main className={styles.screen}>
      <h1 className={styles.title}>PitchTraining</h1>

      {sampleStatus === 'failed' && (
        <div className={styles.error} role="alert">
          <p className={styles.errorMessage}>音の読み込みに失敗しました</p>
          <button type="button" className={styles.retryButton} onClick={onRetryLoad}>
            再読み込み
          </button>
        </div>
      )}
      {blockedTraining !== null && (
        <AudioStartNotice onStarted={() => onStartPractice(blockedTraining)} />
      )}

      <ul className={styles.cards}>
        {TRAININGS.map((training) => {
          // SPEC_01「起動と更新」: 音源の読み込みが終わるまで練習のカードは「準備中」で押せない
          const isReady = sampleStatus === 'ready' && availableTrainings.includes(training)
          return (
            <li key={training}>
              <button
                type="button"
                className={styles.card}
                disabled={!isReady}
                onClick={() => handleSelect(training)}
              >
                <span className={styles.cardName}>{TRAINING_NAMES[training]}</span>
                {!isReady && (
                  <>
                    {' '}
                    <span className={styles.cardStatus}>準備中</span>
                  </>
                )}
              </button>
            </li>
          )
        })}
      </ul>
    </main>
  )
}
