import { useEffect, useEffectEvent, useReducer, useState } from 'react'

import { AudioStartError } from '../../../audio/errors.ts'
import { isAudioRunning, playNotes, stopAllNotes } from '../../../audio/player.ts'
import {
  MELODY_MIDIS,
  buildMelodyNotes,
  formatMelodyAnswerKey,
  generateMelodyQuestion,
} from '../../../quiz/melody/generate.ts'
import { judgeMelodyAnswer } from '../../../quiz/melody/judge.ts'
import type { MelodySettings } from '../../../quiz/melody/settings.ts'
import type { NoteNotation } from '../../../quiz/music/note.ts'
import type { Random } from '../../../quiz/music/random.ts'
import { totalDurationSec } from '../../../quiz/music/scheduledNote.ts'
import type { ScheduledNote } from '../../../quiz/music/scheduledNote.ts'
import { TRAINING_NAMES } from '../../../quiz/record.ts'
import { AudioStartNotice } from '../../components/AudioStartNotice.tsx'
import { ErrorNotice } from '../../components/ErrorNotice.tsx'
import type { AnsweredResult } from '../practice/practiceDefinition.ts'
import { formatMelodyMidi } from './melodyLabels.ts'
import {
  createMelodyPracticeState,
  fixedInputCount,
  isLastInput,
  melodyPracticeReducer,
} from './melodyPracticeReducer.ts'

import styles from './MelodyPracticeScreen.module.css'

// SPEC_01「1 問の流れ」: 正解だった場合は 1 秒後に自動で次へ進む
const AUTO_ADVANCE_DELAY_MS = 1000

/** 正解時の自動送りまでの時間．回答後にもう一度鳴らす問題の音が鳴り終わってから 1 秒待つ */
function autoAdvanceDelayMs(notes: readonly ScheduledNote[]): number {
  return totalDurationSec(notes) * 1000 + AUTO_ADVANCE_DELAY_MS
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

type MelodyPracticeScreenProps = {
  readonly settings: MelodySettings
  readonly notation: NoteNotation
  /** 正解時に自動で次へ進むか（アプリの設定） */
  readonly autoAdvance: boolean
  readonly random: Random
  /** 回答記録の保存に 1 件でも失敗したか（画面の上部に知らせる．error-handling「画面での扱い」） */
  readonly hasSaveError?: boolean
  /** 回答が確定したときに呼ぶ（回答記録の保存用） */
  readonly onAnswered: (result: AnsweredResult) => void
  /** 「終了」で呼ぶ．回答数が 1 以上なら結果画面を経由する（SPEC_01「画面遷移」） */
  readonly onExit: (answeredCount: number) => void
}

export function MelodyPracticeScreen({
  settings,
  notation,
  autoAdvance,
  random,
  hasSaveError = false,
  onAnswered,
  onExit,
}: MelodyPracticeScreenProps) {
  const [state, dispatch] = useReducer(melodyPracticeReducer, null, () =>
    createMelodyPracticeState(generateMelodyQuestion(settings, random, null)),
  )
  // 画面を開いた時点で音声が止まっていれば，最初から「タップして音を有効にする」を出す
  const [needsAudioStart, setNeedsAudioStart] = useState(() => !isAudioRunning())
  const { question, input, judgement } = state
  const correctMidis = question.detail.midis

  function play(notes: readonly ScheduledNote[]) {
    if (!tryPlay(notes)) setNeedsAudioStart(true)
  }

  function advance() {
    const next = generateMelodyQuestion(settings, random, question)
    dispatch({ type: 'next', question: next })
    play(next.notes)
  }

  function handleNoteClick(midi: number) {
    if (judgement !== null) {
      // SPEC_01「1 問の流れ」: 回答後のタップはその音を鳴らす（成績には影響しない）
      play(buildMelodyNotes([midi], question.detail.tempo))
      return
    }
    if (!isLastInput(state)) {
      dispatch({ type: 'input', midi })
      return
    }
    // SPEC_01「メロディの入力」: 全部入力した時点で回答を確定する
    const answerMidis = [...input, midi]
    const result = judgeMelodyAnswer(question, answerMidis)
    dispatch({ type: 'answer', midi, judgement: result })
    onAnswered({
      questionKey: question.questionKey,
      answerKey: formatMelodyAnswerKey(answerMidis),
      correct: result.isCorrect,
      // SPEC_03「回答記録」: 正解の並び・速さ・最初の音の表示を補足に残す
      detail: { ...question.detail },
    })
    // SPEC_01「1 問の流れ」: 回答した直後に問題の音をもう一度鳴らす
    play(question.notes)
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
  const isWaitingAutoAdvance = autoAdvance && judgement?.isCorrect === true && !needsAudioStart
  const autoAdvanceEvent = useEffectEvent(() => advance())
  const autoAdvanceDelay = autoAdvanceDelayMs(question.notes)
  useEffect(() => {
    if (!isWaitingAutoAdvance) return
    const timer = setTimeout(autoAdvanceEvent, autoAdvanceDelay)
    return () => clearTimeout(timer)
  }, [isWaitingAutoAdvance, autoAdvanceDelay])

  function slotClass(index: number): string {
    if (judgement === null) {
      return index < input.length ? `${styles.slot} ${styles.slotFilled}` : styles.slot
    }
    return judgement.positions[index]
      ? `${styles.slot} ${styles.slotCorrect}`
      : `${styles.slot} ${styles.slotIncorrect}`
  }

  function slotText(index: number): string {
    const midi = input[index]
    if (midi === undefined) return '？'
    const name = formatMelodyMidi(midi, notation)
    if (judgement === null) return name
    // SPEC_01「1 問の流れ」: 色だけに頼らず「○」「×」の記号を添える
    return `${judgement.positions[index] ? '○' : '×'} ${name}`
  }

  const canDelete = judgement === null && input.length > fixedInputCount(question)

  return (
    <main className={styles.screen}>
      <header className={styles.header}>
        <button
          type="button"
          className={styles.exitButton}
          onClick={() => onExit(state.answeredCount)}
        >
          終了
        </button>
        <h1 className={styles.title}>{TRAINING_NAMES.melody}</h1>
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
        <ol className={styles.slots} aria-label="入力した音">
          {correctMidis.map((_, index) => (
            <li key={index} className={slotClass(index)}>
              {slotText(index)}
            </li>
          ))}
        </ol>
        <div className={styles.result} role="status">
          {judgement !== null && (
            <>
              <p className={judgement.isCorrect ? styles.resultCorrect : styles.resultIncorrect}>
                {judgement.isCorrect ? '○ 正解' : '× 不正解'}
              </p>
              <p className={styles.correctName}>
                正解: {correctMidis.map((midi) => formatMelodyMidi(midi, notation)).join('・')}
              </p>
            </>
          )}
        </div>
      </section>

      <section className={styles.answers}>
        <div className={styles.notes}>
          {MELODY_MIDIS.map((midi) => (
            <button
              key={midi}
              type="button"
              className={styles.note}
              onClick={() => handleNoteClick(midi)}
            >
              {formatMelodyMidi(midi, notation)}
            </button>
          ))}
        </div>
        <div className={styles.actionArea}>
          {judgement === null ? (
            <button
              type="button"
              className={styles.deleteButton}
              disabled={!canDelete}
              onClick={() => dispatch({ type: 'deleteLast' })}
            >
              1 つ消す
            </button>
          ) : (
            <button type="button" className={styles.nextButton} onClick={advance}>
              次へ
            </button>
          )}
        </div>
      </section>
    </main>
  )
}
