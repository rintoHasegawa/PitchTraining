import { ErrorNotice } from './ErrorNotice.tsx'

import styles from './PracticeHeader.module.css'

type PracticeHeaderProps = {
  /** 練習の名前 */
  readonly title: string
  readonly correctCount: number
  readonly answeredCount: number
  /** 回答記録を保存できなかったか（ヘッダの下に知らせる．練習はそのまま続けられる） */
  readonly hasSaveError: boolean
  /** 「終了」 */
  readonly onExit: () => void
}

/** 練習画面の上部（「終了」・練習の名前・正解数）と，記録を保存できなかったときの知らせ */
export function PracticeHeader({
  title,
  correctCount,
  answeredCount,
  hasSaveError,
  onExit,
}: PracticeHeaderProps) {
  return (
    <>
      <header className={styles.header}>
        <button type="button" className={styles.exitButton} onClick={onExit}>
          終了
        </button>
        <h1 className={styles.title}>{title}</h1>
        <p className={styles.score}>
          正解 {correctCount} / {answeredCount}
        </p>
      </header>

      {hasSaveError && (
        <ErrorNotice
          message="記録を保存できませんでした"
          hint="練習は続けられますが，この回の記録は成績に残らないことがあります"
        />
      )}
    </>
  )
}
