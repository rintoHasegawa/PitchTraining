import { useReducer, useRef } from 'react'

import {
  buildMelodyNotes,
  formatMelodyAnswerKey,
  generateMelodyQuestion,
  melodyQuestionPool,
} from '../../../quiz/melody/generate.ts'
import type { MelodyQuestion } from '../../../quiz/melody/generate.ts'
import { judgeMelodyAnswer } from '../../../quiz/melody/judge.ts'
import type { MelodySettings } from '../../../quiz/melody/settings.ts'
import type { NoteNotation } from '../../../quiz/music/note.ts'
import type { Random } from '../../../quiz/music/random.ts'
import { TRAINING_NAMES } from '../../../quiz/record.ts'
import { AnswerResult } from '../../components/AnswerResult.tsx'
import { PracticeHeader } from '../../components/PracticeHeader.tsx'
import { ReplayButton } from '../../components/ReplayButton.tsx'
import { play, usePracticePlayback } from '../../hooks/usePracticePlayback.ts'
import type { AnsweredResult } from '../practice/practiceDefinition.ts'
import {
  formatMelodyKeyName,
  formatMelodyMidi,
  formatMelodyMidiParts,
} from '../../components/melodyLabels.ts'
import {
  createMelodyPracticeState,
  fixedInputCount,
  isLastInput,
  melodyPracticeReducer,
} from './melodyPracticeReducer.ts'

import styles from './MelodyPracticeScreen.module.css'

// 音名ボタンがこの数より多い（半音階・2 オクターブ）ときは，列を増やして小さめに並べる
const MANY_NOTES_THRESHOLD = 8

/** 音名ボタンの文字．狭いボタンでは「高い」「低い」の後ろで改行する */
function NoteButtonLabel({
  midi,
  notation,
}: {
  readonly midi: number
  readonly notation: NoteNotation
}) {
  const { prefix, name } = formatMelodyMidiParts(midi, notation)
  return (
    <>
      {prefix}
      {prefix !== '' && <wbr />}
      {/* 「ファ#」の「#」だけが次の行に回らないよう，音名は 1 まとまりで折り返さない */}
      <span className={styles.noteName}>{name}</span>
    </>
  )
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
  /** 「終了」で呼ぶ */
  readonly onExit: () => void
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
  const { question, input, judgement } = state
  const correctMidis = question.detail.midis
  // SPEC_01「メロディの入力」: 出題に使う音のボタンを並べる（調がランダムなら問題ごとに変わる）
  const pool = melodyQuestionPool(question)
  const keyName = formatMelodyKeyName(question.detail.scale, question.detail.tonicPc, notation)

  // 自動送りと「次へ」が重なると，再描画の前の advance がもう一度呼ばれる．
  // 同じ問題から 2 回進めない（reducer は 2 回目を無視するので，音だけが別の問題になるのを防ぐ）
  const advancedFromRef = useRef<MelodyQuestion | null>(null)

  function advance() {
    if (advancedFromRef.current === question) return
    advancedFromRef.current = question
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
      // SPEC_03「回答記録」: 正解の並び・速さ・最初の音の表示・音階・主音・音域を補足に残す
      detail: { ...question.detail },
    })
    // SPEC_01「1 問の流れ」: 回答した直後に問題の音をもう一度鳴らす
    play(question.notes)
  }

  usePracticePlayback({
    questionNotes: question.notes,
    isWaitingAutoAdvance: autoAdvance && judgement?.isCorrect === true,
    onAdvance: advance,
  })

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
      <PracticeHeader
        title={TRAINING_NAMES.melody}
        correctCount={state.correctCount}
        answeredCount={state.answeredCount}
        hasSaveError={hasSaveError}
        onExit={onExit}
      />

      <section className={styles.center}>
        <ReplayButton onReplay={() => play(question.notes)} />
        {keyName !== null && <p className={styles.keyName}>{keyName}</p>}
        <ol className={styles.slots} aria-label="入力した音">
          {correctMidis.map((_, index) => (
            <li key={index} className={slotClass(index)}>
              {slotText(index)}
            </li>
          ))}
        </ol>
        <AnswerResult
          result={
            judgement === null
              ? null
              : {
                  isCorrect: judgement.isCorrect,
                  correctText: correctMidis
                    .map((midi) => formatMelodyMidi(midi, notation))
                    .join('・'),
                }
          }
        />
      </section>

      <section className={styles.answers}>
        <div
          className={
            pool.length > MANY_NOTES_THRESHOLD
              ? `${styles.notes} ${styles.notesMany}`
              : styles.notes
          }
        >
          {pool.map((midi) => (
            <button
              key={midi}
              type="button"
              className={styles.note}
              onClick={() => handleNoteClick(midi)}
            >
              <NoteButtonLabel midi={midi} notation={notation} />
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
