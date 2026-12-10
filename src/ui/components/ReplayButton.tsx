import styles from './ReplayButton.module.css'

type ReplayButtonProps = {
  /** 問題の音をもう一度鳴らす */
  readonly onReplay: () => void
}

/** 練習画面の「もう一度聴く」ボタン */
export function ReplayButton({ onReplay }: ReplayButtonProps) {
  return (
    <button type="button" className={styles.replayButton} onClick={onReplay}>
      もう一度聴く
    </button>
  )
}
