import { useReducer, useRef } from 'react'

import { AnswerResult } from '../../components/AnswerResult.tsx'
import { PracticeHeader } from '../../components/PracticeHeader.tsx'
import { ReplayButton } from '../../components/ReplayButton.tsx'
import { play, usePracticePlayback } from '../../hooks/usePracticePlayback.ts'
import type { AnsweredResult, PracticeDefinition, PracticeQuestion } from './practiceDefinition.ts'
import { createPracticeState, practiceReducer } from './practiceReducer.ts'

import styles from './PracticeScreen.module.css'

// SPEC_01「選択肢の並べ方」: 1 行に 2〜4 個を並べる
function optionColumnsClass(optionCount: number): string {
  if (optionCount <= 4) return styles.columns2
  if (optionCount <= 9) return styles.columns3
  return styles.columns4
}

type PracticeScreenProps<Q extends PracticeQuestion<K>, K extends string> = {
  /** 練習の名前（画面の上部に出す） */
  readonly title: string
  readonly definition: PracticeDefinition<Q, K>
  /** 正解時に自動で次へ進むか（アプリの設定） */
  readonly isAutoAdvance: boolean
  /** 回答記録を保存できなかったか（画面の上部に知らせる．練習はそのまま続けられる） */
  readonly hasSaveError?: boolean
  /** 回答するたびに 1 回呼ぶ（記録の保存は呼び出し元が行う） */
  readonly onAnswered: (result: AnsweredResult) => void
  /** 「終了」（SPEC_01「画面遷移」: 練習中の「戻る」も終了として扱う） */
  readonly onExit: () => void
}

export function PracticeScreen<Q extends PracticeQuestion<K>, K extends string>({
  title,
  definition,
  isAutoAdvance,
  hasSaveError = false,
  onAnswered,
  onExit,
}: PracticeScreenProps<Q, K>) {
  const [state, dispatch] = useReducer(practiceReducer<Q, K>, definition, (initial) =>
    createPracticeState<Q, K>(initial.generate(null)),
  )
  const { question, answer } = state
  const answerNote = definition.answerNote?.(question) ?? null

  // 自動送りと「次へ」が重なると，再描画の前の advance がもう一度呼ばれる．
  // 同じ問題から 2 回進めない（reducer は 2 回目を無視するので，音だけが別の問題になるのを防ぐ）
  const advancedFromRef = useRef<Q | null>(null)

  function advance() {
    if (advancedFromRef.current === question) return
    advancedFromRef.current = question
    const next = definition.generate(question)
    dispatch({ type: 'next', question: next })
    play(next.notes)
  }

  function handleOptionClick(key: K) {
    if (answer === null) {
      const isCorrect = definition.judge(question, key)
      dispatch({ type: 'answer', answerKey: key, isCorrect })
      // SPEC_02「正誤と記録」: 回答した時点で正誤を記録する
      onAnswered({
        questionKey: question.questionKey,
        answerKey: key,
        correct: isCorrect,
        detail: { ...question.detail },
      })
      // SPEC_01「1 問の流れ」: 回答した直後に問題の音をもう一度鳴らす
      play(question.notes)
      return
    }
    // SPEC_01「1 問の流れ」: 回答後のタップは聴き比べ（成績には影響しない）
    play(definition.optionNotes(question, key))
  }

  usePracticePlayback({
    questionNotes: question.notes,
    isWaitingAutoAdvance: isAutoAdvance && answer?.isCorrect === true,
    onAdvance: advance,
  })

  function optionClass(key: K): string {
    if (answer === null) return styles.option
    if (key === question.questionKey) return `${styles.option} ${styles.optionCorrect}`
    if (key === answer.answerKey) return `${styles.option} ${styles.optionIncorrect}`
    return styles.option
  }

  return (
    <main className={styles.screen}>
      <PracticeHeader
        title={title}
        correctCount={state.correctCount}
        answeredCount={state.answeredCount}
        hasSaveError={hasSaveError}
        onExit={onExit}
      />

      <section className={styles.center}>
        <ReplayButton onReplay={() => play(question.notes)} />
        <AnswerResult
          result={
            answer === null
              ? null
              : {
                  isCorrect: answer.isCorrect,
                  correctText: definition.optionLabel(question.questionKey),
                  note: answerNote,
                }
          }
        />
      </section>

      <section className={styles.answers}>
        <div className={`${styles.options} ${optionColumnsClass(definition.options.length)}`}>
          {definition.options.map((key) => (
            <button
              key={key}
              type="button"
              className={optionClass(key)}
              onClick={() => handleOptionClick(key)}
            >
              {definition.optionLabel(key)}
            </button>
          ))}
        </div>
        <div className={styles.nextArea}>
          {answer !== null && (
            <button type="button" className={styles.nextButton} onClick={advance}>
              次へ
            </button>
          )}
        </div>
      </section>
    </main>
  )
}
