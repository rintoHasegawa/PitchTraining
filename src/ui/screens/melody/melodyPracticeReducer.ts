// メロディの練習画面の状態遷移（入力中 → 回答済み → 次へ）．React に依存しない純粋な関数にする

import { initialMelodyInput } from '../../../quiz/melody/generate.ts'
import type { MelodyQuestion } from '../../../quiz/melody/generate.ts'
import type { MelodyJudgement } from '../../../quiz/melody/judge.ts'

export type MelodyPracticeState = {
  readonly question: MelodyQuestion
  /** 何問目か（1 始まり） */
  readonly questionNumber: number
  /** 入力済みの音（MIDI ノート番号．最初の音を表示する場合は 1 音目を含む） */
  readonly input: readonly number[]
  /** 今の問題の判定（未回答なら null） */
  readonly judgement: MelodyJudgement | null
  readonly correctCount: number
  readonly answeredCount: number
}

export type MelodyPracticeAction =
  | { readonly type: 'input'; readonly midi: number }
  | { readonly type: 'deleteLast' }
  | { readonly type: 'answer'; readonly midi: number; readonly judgement: MelodyJudgement }
  | { readonly type: 'next'; readonly question: MelodyQuestion }

export function createMelodyPracticeState(firstQuestion: MelodyQuestion): MelodyPracticeState {
  return {
    question: firstQuestion,
    questionNumber: 1,
    input: initialMelodyInput(firstQuestion),
    judgement: null,
    correctCount: 0,
    answeredCount: 0,
  }
}

/** 「1 つ消す」で消せない入力の数（最初の音を表示する場合は 1 音目） */
export function fixedInputCount(question: MelodyQuestion): number {
  return initialMelodyInput(question).length
}

/** 次の 1 音で全部の音が入力済みになるか（なるならその音で回答を確定する） */
export function isLastInput(state: MelodyPracticeState): boolean {
  return state.input.length + 1 === state.question.detail.midis.length
}

export function melodyPracticeReducer(
  state: MelodyPracticeState,
  action: MelodyPracticeAction,
): MelodyPracticeState {
  switch (action.type) {
    case 'input':
      // 回答後の入力は聴き比べなので状態を変えない．最後の 1 音は 'answer' で入れる
      if (state.judgement !== null || state.input.length + 1 >= state.question.detail.midis.length)
        return state
      return { ...state, input: [...state.input, action.midi] }
    case 'deleteLast':
      if (state.judgement !== null || state.input.length <= fixedInputCount(state.question))
        return state
      return { ...state, input: state.input.slice(0, -1) }
    case 'answer':
      // SPEC_02「正誤と記録」: 1 問につき回答は 1 回
      if (state.judgement !== null || !isLastInput(state)) return state
      return {
        ...state,
        input: [...state.input, action.midi],
        judgement: action.judgement,
        correctCount: state.correctCount + (action.judgement.isCorrect ? 1 : 0),
        answeredCount: state.answeredCount + 1,
      }
    case 'next':
      // 自動送りと「次へ」が重なった場合に 2 問進まないよう，未回答のときは無視する
      if (state.judgement === null) return state
      return {
        ...state,
        question: action.question,
        questionNumber: state.questionNumber + 1,
        input: initialMelodyInput(action.question),
        judgement: null,
      }
  }
}
