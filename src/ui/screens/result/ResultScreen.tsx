import type { NoteNotation } from '../../../quiz/music/note.ts'
import { TRAINING_NAMES } from '../../../quiz/record.ts'
import type { AnswerRecord, Training } from '../../../quiz/record.ts'
import { calculateSessionResult } from '../../../quiz/stats/session.ts'
import { formatAnswerKey, formatQuestionKey } from '../../components/answerKeyLabels.ts'
import { formatRate } from '../../components/formatRate.ts'
import { ScreenHeader } from '../../components/ScreenHeader.tsx'

import styles from './ResultScreen.module.css'

type ResultScreenProps = {
  readonly training: Training
  readonly sessionId: string
  /** この回の回答（メモリ上で持っているもの．保存に失敗した回答も含めて集計する） */
  readonly records: readonly AnswerRecord[]
  readonly notation: NoteNotation
  /** 「もう一度」（同じ練習を再開する） */
  readonly onRetry: () => void
  readonly onHome: () => void
}

/** 練習を終えたときの結果（SPEC_01「結果画面」） */
export function ResultScreen({
  training,
  sessionId,
  records,
  notation,
  onRetry,
  onHome,
}: ResultScreenProps) {
  const { accuracy, mistakes } = calculateSessionResult(records, sessionId)

  return (
    <main className={styles.screen}>
      <ScreenHeader title={`${TRAINING_NAMES[training]}の結果`} onBack={onHome} />

      <dl className={styles.summary}>
        <div className={styles.summaryItem}>
          <dt>回答数</dt>
          <dd>{accuracy.answeredCount} 問</dd>
        </div>
        <div className={styles.summaryItem}>
          <dt>正答数</dt>
          <dd>{accuracy.correctCount} 問</dd>
        </div>
        <div className={styles.summaryItem}>
          <dt>正答率</dt>
          <dd>{formatRate(accuracy.rate)}</dd>
        </div>
      </dl>

      <section className={styles.mistakes} aria-labelledby="result-mistakes-heading">
        <h2 id="result-mistakes-heading" className={styles.heading}>
          間違えた問題
        </h2>
        {mistakes.length === 0 ? (
          <p className={styles.empty}>間違えた問題はありません</p>
        ) : (
          <ul className={styles.mistakeList}>
            {mistakes.map((mistake, index) => (
              // 同じ問題を同じ回答で何度も間違えることがあるため，回答した順の位置で区別する
              <li key={index} className={styles.mistake}>
                {formatQuestionKey(training, mistake.questionKey, notation)} →{' '}
                {formatAnswerKey(training, mistake.answerKey, notation)}と回答
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className={styles.actions}>
        <button type="button" className={styles.primaryButton} onClick={onRetry}>
          もう一度
        </button>
        <button type="button" className={styles.secondaryButton} onClick={onHome}>
          ホームへ
        </button>
      </div>
    </main>
  )
}
