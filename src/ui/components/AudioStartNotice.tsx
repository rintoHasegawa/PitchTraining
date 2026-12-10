import { startAudio } from '../../audio/player.ts'

import styles from './AudioStartNotice.module.css'

type AudioStartNoticeProps = {
  /** 音声を開始できたときに呼ぶ（中断していた再生や練習の開始をやり直す） */
  readonly onStarted: () => void
}

/** 音声を開始できなかったときの表示（error-handling「画面での扱い」） */
export function AudioStartNotice({ onStarted }: AudioStartNoticeProps) {
  function handleClick() {
    // iOS はタップの処理の中でないと音声を開始できないため，クリックの処理から直接呼ぶ
    startAudio().then(onStarted, (error: unknown) => {
      // 表示はそのまま残し，もう一度タップしてもらう
      console.error('音声を開始できませんでした', error)
    })
  }

  return (
    <div className={styles.notice} role="alert">
      <p className={styles.message}>音を再生できませんでした．</p>
      <button type="button" className={styles.button} onClick={handleClick}>
        タップして音を有効にする
      </button>
    </div>
  )
}
