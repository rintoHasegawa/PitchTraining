import styles from './ErrorNotice.module.css'

type ErrorNoticeProps = {
  /** 何が起きたか（例:「記録を保存できませんでした」） */
  readonly message: string
  /** 利用者がすべきこと・この後どうなるか（error-handling「画面での扱い」） */
  readonly hint?: string
}

/** 端末の環境による失敗を画面の上部に知らせる表示（保存の失敗等．操作はそのまま続けられる） */
export function ErrorNotice({ message, hint }: ErrorNoticeProps) {
  return (
    <div className={styles.notice} role="alert">
      <p className={styles.message}>{message}</p>
      {hint !== undefined && <p className={styles.hint}>{hint}</p>}
    </div>
  )
}
