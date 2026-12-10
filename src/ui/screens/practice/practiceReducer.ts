// 練習画面の状態遷移（出題中 → 回答済み → 次へ）．React に依存しない純粋な関数にする

export type PracticeAnswer<K extends string> = {
  readonly answerKey: K
  readonly isCorrect: boolean
}

export type PracticeState<Q, K extends string> = {
  readonly question: Q
  /** 何問目か（1 始まり） */
  readonly questionNumber: number
  /** 今の問題への回答（未回答なら null） */
  readonly answer: PracticeAnswer<K> | null
  readonly correctCount: number
  readonly answeredCount: number
}

export type PracticeAction<Q, K extends string> =
  | { readonly type: 'answer'; readonly answerKey: K; readonly isCorrect: boolean }
  | { readonly type: 'next'; readonly question: Q }

export function createPracticeState<Q, K extends string>(firstQuestion: Q): PracticeState<Q, K> {
  return {
    question: firstQuestion,
    questionNumber: 1,
    answer: null,
    correctCount: 0,
    answeredCount: 0,
  }
}

export function practiceReducer<Q, K extends string>(
  state: PracticeState<Q, K>,
  action: PracticeAction<Q, K>,
): PracticeState<Q, K> {
  switch (action.type) {
    case 'answer':
      // SPEC_02「正誤と記録」: 1 問につき回答は 1 回．回答後のタップは聴き比べなので状態を変えない
      if (state.answer !== null) return state
      return {
        ...state,
        answer: { answerKey: action.answerKey, isCorrect: action.isCorrect },
        correctCount: state.correctCount + (action.isCorrect ? 1 : 0),
        answeredCount: state.answeredCount + 1,
      }
    case 'next':
      // 自動送りと「次へ」が重なった場合に 2 問進まないよう，未回答のときは無視する
      if (state.answer === null) return state
      return {
        ...state,
        question: action.question,
        questionNumber: state.questionNumber + 1,
        answer: null,
      }
  }
}
