import styles from './AnswerResult.module.css'

type AnswerResultProps = {
  /** 回答の結果（回答前は null．欄だけを出して中身は空にする） */
  readonly result: {
    readonly isCorrect: boolean
    /** 「正解: 」の後ろに出す文言 */
    readonly correctText: string
    /** 正解の下に添える補足（和音の構成音など） */
    readonly note?: string | null
  } | null
}

/** 練習画面の結果の欄（「○ 正解」「× 不正解」と正解の表示） */
export function AnswerResult({ result }: AnswerResultProps) {
  return (
    <div className={styles.result} role="status">
      {result !== null && (
        <>
          <p className={result.isCorrect ? styles.resultCorrect : styles.resultIncorrect}>
            {result.isCorrect ? '○ 正解' : '× 不正解'}
          </p>
          <p className={styles.correctName}>正解: {result.correctText}</p>
          {result.note != null && <p className={styles.correctName}>{result.note}</p>}
        </>
      )}
    </div>
  )
}
