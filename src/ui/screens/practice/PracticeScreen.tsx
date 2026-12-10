import { useEffect, useEffectEvent, useReducer, useState } from 'react'

import { AudioStartError } from '../../../audio/errors.ts'
import { isAudioRunning, playNotes, stopAllNotes } from '../../../audio/player.ts'
import { totalDurationSec } from '../../../quiz/music/scheduledNote.ts'
import type { ScheduledNote } from '../../../quiz/music/scheduledNote.ts'
import { AudioStartNotice } from '../../components/AudioStartNotice.tsx'
import { ErrorNotice } from '../../components/ErrorNotice.tsx'
import type { AnsweredResult, PracticeDefinition, PracticeQuestion } from './practiceDefinition.ts'
import { createPracticeState, practiceReducer } from './practiceReducer.ts'

import styles from './PracticeScreen.module.css'

// SPEC_01「1 問の流れ」: 正解だった場合は 1 秒後に自動で次へ進む
const AUTO_ADVANCE_DELAY_MS = 1000

/** 正解時の自動送りまでの時間．回答後にもう一度鳴らす問題の音が鳴り終わってから 1 秒待つ */
function autoAdvanceDelayMs(notes: readonly ScheduledNote[]): number {
  return totalDurationSec(notes) * 1000 + AUTO_ADVANCE_DELAY_MS
}

// SPEC_01「選択肢の並べ方」: 1 行に 2〜4 個を並べる
function optionColumnsClass(optionCount: number): string {
  if (optionCount <= 4) return styles.columns2
  if (optionCount <= 9) return styles.columns3
  return styles.columns4
}

/** 前の音を止めてから鳴らす．音声が止まっていて鳴らせなかったときは false */
function tryPlay(notes: readonly ScheduledNote[]): boolean {
  // 前の音を残さない（もう一度聴く・聴き比べ・次へで音が重ならないように）
  stopAllNotes()
  try {
    playNotes(notes)
    return true
  } catch (error) {
    if (!(error instanceof AudioStartError)) throw error
    // iOS ではアプリを裏に回すと音声が止まることがある．タップで開始し直してもらう
    console.error('音を再生できませんでした', error)
    return false
  }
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
  // 画面を開いた時点で音声が止まっていれば，最初から「タップして音を有効にする」を出す
  const [needsAudioStart, setNeedsAudioStart] = useState(() => !isAudioRunning())
  const { question, answer } = state

  function play(notes: readonly ScheduledNote[]) {
    if (!tryPlay(notes)) setNeedsAudioStart(true)
  }

  function advance() {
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

  function handleAudioStarted() {
    setNeedsAudioStart(false)
    play(question.notes)
  }

  // SPEC_01「1 問の流れ」: 1 問目の音は画面を開いた時点で自動で鳴らす
  // 鳴らせない場合は needsAudioStart の初期値で案内を出しているため，ここでは状態を変えない
  const playFirstQuestion = useEffectEvent(() => {
    if (!needsAudioStart) tryPlay(question.notes)
  })
  useEffect(() => {
    playFirstQuestion()
    return () => stopAllNotes()
  }, [])

  // 「タップして音を有効にする」を出している間は，聴いていない次の問題へ進まないよう自動で進まない
  const isWaitingAutoAdvance = isAutoAdvance && answer?.isCorrect === true && !needsAudioStart
  const autoAdvance = useEffectEvent(() => advance())
  const autoAdvanceDelay = autoAdvanceDelayMs(question.notes)
  useEffect(() => {
    if (!isWaitingAutoAdvance) return
    const timer = setTimeout(autoAdvance, autoAdvanceDelay)
    return () => clearTimeout(timer)
  }, [isWaitingAutoAdvance, autoAdvanceDelay])

  function optionClass(key: K): string {
    if (answer === null) return styles.option
    if (key === question.questionKey) return `${styles.option} ${styles.optionCorrect}`
    if (key === answer.answerKey) return `${styles.option} ${styles.optionIncorrect}`
    return styles.option
  }

  return (
    <main className={styles.screen}>
      <header className={styles.header}>
        <button type="button" className={styles.exitButton} onClick={onExit}>
          終了
        </button>
        <h1 className={styles.title}>{title}</h1>
        <p className={styles.score}>
          正解 {state.correctCount} / {state.answeredCount}
        </p>
      </header>

      {hasSaveError && (
        <ErrorNotice
          message="記録を保存できませんでした"
          hint="練習は続けられますが，この回の記録は成績に残らないことがあります"
        />
      )}
      {needsAudioStart && <AudioStartNotice onStarted={handleAudioStarted} />}

      <section className={styles.center}>
        <button type="button" className={styles.replayButton} onClick={() => play(question.notes)}>
          もう一度聴く
        </button>
        <div className={styles.result} role="status">
          {answer !== null && (
            <>
              <p className={answer.isCorrect ? styles.resultCorrect : styles.resultIncorrect}>
                {answer.isCorrect ? '○ 正解' : '× 不正解'}
              </p>
              <p className={styles.correctName}>
                正解: {definition.optionLabel(question.questionKey)}
              </p>
            </>
          )}
        </div>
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
