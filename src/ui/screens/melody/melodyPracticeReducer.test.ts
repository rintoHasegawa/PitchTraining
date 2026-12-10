import { describe, expect, test } from 'vitest'
import { buildMelodyNotes } from '../../../quiz/melody/generate.ts'
import type { MelodyQuestion } from '../../../quiz/melody/generate.ts'
import { judgeMelodyAnswer } from '../../../quiz/melody/judge.ts'
import {
  createMelodyPracticeState,
  fixedInputCount,
  isLastInput,
  melodyPracticeReducer,
} from './melodyPracticeReducer.ts'
import type { MelodyPracticeAction, MelodyPracticeState } from './melodyPracticeReducer.ts'

function makeQuestion(midis: number[], isFirstNoteShown: boolean): MelodyQuestion {
  return {
    training: 'melody',
    questionKey: `len${midis.length}` as MelodyQuestion['questionKey'],
    notes: buildMelodyNotes(midis, 'normal'),
    detail: {
      midis,
      tempo: 'normal',
      isFirstNoteShown,
      scale: 'major',
      tonicPc: 0,
      range: 'oneOctave',
    },
  }
}

function apply(state: MelodyPracticeState, actions: MelodyPracticeAction[]): MelodyPracticeState {
  return actions.reduce(melodyPracticeReducer, state)
}

/** 画面と同じ手順で最後の 1 音を入れて回答を確定する */
function answerWith(state: MelodyPracticeState, lastMidi: number): MelodyPracticeState {
  const judgement = judgeMelodyAnswer(state.question, [...state.input, lastMidi])
  return melodyPracticeReducer(state, { type: 'answer', midi: lastMidi, judgement })
}

describe('createMelodyPracticeState', () => {
  test('最初の音を表示する場合は 1 音目を入力済みにして始める', () => {
    const state = createMelodyPracticeState(makeQuestion([60, 62, 64], true))
    expect(state.input).toEqual([60])
    expect(state.questionNumber).toBe(1)
    expect(state.judgement).toBeNull()
    expect(state.correctCount).toBe(0)
    expect(state.answeredCount).toBe(0)
  })

  test('最初の音を表示しない場合は入力が空で始める', () => {
    const state = createMelodyPracticeState(makeQuestion([60, 62, 64], false))
    expect(state.input).toEqual([])
  })
})

describe('fixedInputCount', () => {
  test('最初の音を表示する場合は 1 音が消せない', () => {
    expect(fixedInputCount(makeQuestion([60, 62, 64], true))).toBe(1)
  })

  test('最初の音を表示しない場合は消せない音は無い', () => {
    expect(fixedInputCount(makeQuestion([60, 62, 64], false))).toBe(0)
  })
})

describe('melodyPracticeReducer の input', () => {
  test('タップした音を入力の末尾に加える', () => {
    const state = createMelodyPracticeState(makeQuestion([60, 62, 64, 65], false))
    expect(
      apply(state, [
        { type: 'input', midi: 67 },
        { type: 'input', midi: 72 },
      ]).input,
    ).toEqual([67, 72])
  })

  test('最後の 1 音は input では入らない（回答の確定で入れる）', () => {
    const state = createMelodyPracticeState(makeQuestion([60, 62, 64], true))
    const afterSecond = melodyPracticeReducer(state, { type: 'input', midi: 62 })
    expect(afterSecond.input).toEqual([60, 62])
    expect(melodyPracticeReducer(afterSecond, { type: 'input', midi: 64 })).toEqual(afterSecond)
  })

  test('回答後の入力（聴き比べ）は状態を変えない', () => {
    const state = createMelodyPracticeState(makeQuestion([60, 62, 64], true))
    const done = answerWith(melodyPracticeReducer(state, { type: 'input', midi: 62 }), 64)
    expect(melodyPracticeReducer(done, { type: 'input', midi: 60 })).toEqual(done)
  })
})

describe('isLastInput', () => {
  test('あと 1 音で全部入力になるときに true になる', () => {
    const state = createMelodyPracticeState(makeQuestion([60, 62, 64], true))
    expect(isLastInput(state)).toBe(false)
    expect(isLastInput(melodyPracticeReducer(state, { type: 'input', midi: 62 }))).toBe(true)
  })

  test('最初の音を表示しない 3 音のメロディは 2 音入力した後に true になる', () => {
    const state = createMelodyPracticeState(makeQuestion([60, 62, 64], false))
    expect(isLastInput(apply(state, [{ type: 'input', midi: 60 }]))).toBe(false)
    expect(
      isLastInput(
        apply(state, [
          { type: 'input', midi: 60 },
          { type: 'input', midi: 62 },
        ]),
      ),
    ).toBe(true)
  })
})

describe('melodyPracticeReducer の deleteLast（1 つ消す）', () => {
  test('直前の入力を 1 つ取り消す', () => {
    const state = createMelodyPracticeState(makeQuestion([60, 62, 64, 65], false))
    const entered = apply(state, [
      { type: 'input', midi: 67 },
      { type: 'input', midi: 72 },
    ])
    expect(melodyPracticeReducer(entered, { type: 'deleteLast' }).input).toEqual([67])
  })

  test('最初の音を表示する場合，表示した 1 音目は消せない', () => {
    const state = createMelodyPracticeState(makeQuestion([60, 62, 64], true))
    expect(melodyPracticeReducer(state, { type: 'deleteLast' })).toEqual(state)
  })

  test('最初の音を表示する場合，2 音目は消せて 1 音目は残る', () => {
    const state = createMelodyPracticeState(makeQuestion([60, 62, 64], true))
    const entered = melodyPracticeReducer(state, { type: 'input', midi: 64 })
    const deleted = apply(entered, [{ type: 'deleteLast' }, { type: 'deleteLast' }])
    expect(deleted.input).toEqual([60])
  })

  test('最初の音を表示しない場合，入力が空なら何もしない', () => {
    const state = createMelodyPracticeState(makeQuestion([60, 62, 64], false))
    expect(melodyPracticeReducer(state, { type: 'deleteLast' })).toEqual(state)
  })

  test('回答後は消せない', () => {
    const state = createMelodyPracticeState(makeQuestion([60, 62, 64], true))
    const done = answerWith(melodyPracticeReducer(state, { type: 'input', midi: 62 }), 64)
    expect(melodyPracticeReducer(done, { type: 'deleteLast' })).toEqual(done)
  })
})

describe('melodyPracticeReducer の answer（全部入力で回答確定）', () => {
  test('全部の音を入力すると回答が確定し，正解なら正答数と回答数が 1 ずつ増える', () => {
    const state = createMelodyPracticeState(makeQuestion([60, 62, 64], true))
    const done = answerWith(melodyPracticeReducer(state, { type: 'input', midi: 62 }), 64)
    expect(done.input).toEqual([60, 62, 64])
    expect(done.judgement).toEqual({ isCorrect: true, positions: [true, true, true] })
    expect(done.correctCount).toBe(1)
    expect(done.answeredCount).toBe(1)
  })

  test('1 つでも違えば不正解で，位置ごとの正誤が残る', () => {
    const state = createMelodyPracticeState(makeQuestion([60, 62, 64, 65], false))
    const entered = apply(state, [
      { type: 'input', midi: 60 },
      { type: 'input', midi: 64 },
      { type: 'input', midi: 64 },
    ])
    const done = answerWith(entered, 65)
    expect(done.judgement).toEqual({ isCorrect: false, positions: [true, false, true, true] })
    expect(done.correctCount).toBe(0)
    expect(done.answeredCount).toBe(1)
  })

  test('まだ最後の 1 音でないときの answer は無視する', () => {
    const state = createMelodyPracticeState(makeQuestion([60, 62, 64], false))
    const action: MelodyPracticeAction = {
      type: 'answer',
      midi: 60,
      judgement: { isCorrect: true, positions: [true, true, true] },
    }
    expect(melodyPracticeReducer(state, action)).toEqual(state)
  })

  test('回答済みの問題への 2 回目の answer は無視する（1 問につき回答は 1 回）', () => {
    const state = createMelodyPracticeState(makeQuestion([60, 62, 64], true))
    const done = answerWith(melodyPracticeReducer(state, { type: 'input', midi: 62 }), 65)
    const again = melodyPracticeReducer(done, {
      type: 'answer',
      midi: 64,
      judgement: { isCorrect: true, positions: [true, true, true] },
    })
    expect(again).toEqual(done)
  })
})

describe('melodyPracticeReducer の next', () => {
  test('未回答のときの next は無視する', () => {
    const state = createMelodyPracticeState(makeQuestion([60, 62, 64], true))
    expect(
      melodyPracticeReducer(state, { type: 'next', question: makeQuestion([64, 65, 67], true) }),
    ).toEqual(state)
  })

  test('回答後の next で次の問題に進み，問題番号が増えて判定が消え，入力が次の問題の初期状態になる', () => {
    const state = createMelodyPracticeState(makeQuestion([60, 62, 64], true))
    const done = answerWith(melodyPracticeReducer(state, { type: 'input', midi: 62 }), 64)
    const nextQuestion = makeQuestion([67, 65, 64], true)
    const next = melodyPracticeReducer(done, { type: 'next', question: nextQuestion })
    expect(next.question).toBe(nextQuestion)
    expect(next.questionNumber).toBe(2)
    expect(next.judgement).toBeNull()
    expect(next.input).toEqual([67])
    expect(next.correctCount).toBe(1)
    expect(next.answeredCount).toBe(1)
  })

  test('最初の音を表示しない問題に進むと入力は空になる', () => {
    const state = createMelodyPracticeState(makeQuestion([60, 62, 64], false))
    const entered = apply(state, [
      { type: 'input', midi: 60 },
      { type: 'input', midi: 62 },
    ])
    const done = answerWith(entered, 64)
    const next = melodyPracticeReducer(done, {
      type: 'next',
      question: makeQuestion([67, 65, 64], false),
    })
    expect(next.input).toEqual([])
  })

  test('回答後に next を 2 回続けても 1 問しか進まない', () => {
    const state = createMelodyPracticeState(makeQuestion([60, 62, 64], true))
    const done = answerWith(melodyPracticeReducer(state, { type: 'input', midi: 62 }), 64)
    const once = melodyPracticeReducer(done, {
      type: 'next',
      question: makeQuestion([67, 65, 64], true),
    })
    const twice = melodyPracticeReducer(once, {
      type: 'next',
      question: makeQuestion([72, 71, 69], true),
    })
    expect(twice).toEqual(once)
  })
})
