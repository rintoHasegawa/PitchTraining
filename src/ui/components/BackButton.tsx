import styles from './BackButton.module.css'

type BackButtonProps = {
  readonly onClick: () => void
}

/** ホーム以外の画面の左上に置く「戻る」ボタン（SPEC_01「画面遷移」） */
export function BackButton({ onClick }: BackButtonProps) {
  return (
    <button type="button" className={styles.button} onClick={onClick}>
      戻る
    </button>
  )
}
