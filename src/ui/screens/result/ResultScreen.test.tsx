import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, test, vi } from 'vitest'

import type { NoteNotation } from '../../../quiz/music/note.ts'
import type { AnswerRecord, Training } from '../../../quiz/record.ts'
import { ResultScreen } from './ResultScreen.tsx'

const SESSION_ID = 'session-1'

function answer(
  training: Training,
  questionKey: string,
  answerKey: string,
  answeredAt: number,
  sessionId = SESSION_ID,
): AnswerRecord {
  return {
    answeredAt,
    sessionId,
    training,
    questionKey,
    answerKey,
    correct: questionKey === answerKey,
    detail: {},
  }
}

function melodyAnswer(length: number, answerKey: string, correct: boolean, answeredAt: number) {
  return {
    answeredAt,
    sessionId: SESSION_ID,
    training: 'melody' as const,
    questionKey: `len${length}`,
    answerKey,
    correct,
    detail: {},
  } satisfies AnswerRecord
}

type RenderOptions = {
  readonly training?: Training
  readonly records: readonly AnswerRecord[]
  readonly notation?: NoteNotation
}

function renderResult({ training = 'interval', records, notation = 'solfege' }: RenderOptions) {
  const onRetry = vi.fn()
  const onHome = vi.fn()
  render(
    <ResultScreen
      training={training}
      sessionId={SESSION_ID}
      records={records}
      notation={notation}
      onRetry={onRetry}
      onHome={onHome}
    />,
  )
  return { onRetry, onHome }
}

/** 「回答数」等の項目の値（dt の次の dd） */
function summaryValue(label: string): string | null {
  return screen.getByText(label, { selector: 'dt' }).nextElementSibling?.textContent ?? null
}

function mistakeItems(): string[] {
  const section = screen.getByRole('region', { name: '間違えた問題' })
  return within(section)
    .queryAllByRole('listitem')
    .map((item) => item.textContent ?? '')
}

describe('ResultScreen', () => {
  test('画面名に練習の種類を出す', () => {
    renderResult({ records: [] })
    expect(screen.getByRole('heading', { level: 1, name: '音程の結果' })).toBeInTheDocument()
  })

  test('今回の回答数・正答数・正答率を表示する', () => {
    renderResult({
      records: [
        answer('interval', 'P5', 'P5', 1),
        answer('interval', 'M6', 'm6', 2),
        answer('interval', 'P4', 'P4', 3),
        answer('interval', 'M3', 'M3', 4),
      ],
    })
    expect(summaryValue('回答数')).toBe('4 問')
    expect(summaryValue('正答数')).toBe('3 問')
    expect(summaryValue('正答率')).toBe('75%')
  })

  test('別の練習の回答は集計に含めない', () => {
    renderResult({
      records: [
        answer('interval', 'P5', 'P5', 1),
        answer('interval', 'M6', 'm6', 2, 'other-session'),
      ],
    })
    expect(summaryValue('回答数')).toBe('1 問')
    expect(summaryValue('正答率')).toBe('100%')
    expect(mistakeItems()).toEqual([])
  })

  test('音程の間違えた問題を「長 6 度 → 短 6 度と回答」の形で出す', () => {
    renderResult({
      records: [answer('interval', 'P5', 'P5', 1), answer('interval', 'M6', 'm6', 2)],
    })
    expect(mistakeItems()).toEqual(['長 6 度 → 短 6 度と回答'])
  })

  test('間違えた問題を回答した順に並べ，同じ間違いも回数分出す', () => {
    renderResult({
      records: [
        answer('interval', 'P4', 'P5', 1),
        answer('interval', 'M6', 'm6', 2),
        answer('interval', 'P4', 'P5', 3),
      ],
    })
    expect(mistakeItems()).toEqual([
      '完全 4 度 → 完全 5 度と回答',
      '長 6 度 → 短 6 度と回答',
      '完全 4 度 → 完全 5 度と回答',
    ])
  })

  test('単音の間違えた問題をドレミの表記で「ファ# → ソと回答」と出す', () => {
    renderResult({ training: 'note', records: [answer('note', 'F#', 'G', 1)] })
    expect(mistakeItems()).toEqual(['ファ# → ソと回答'])
  })

  test('単音の間違えた問題は CDE の表記の設定に従う', () => {
    renderResult({
      training: 'note',
      notation: 'letter',
      records: [answer('note', 'F#', 'G', 1)],
    })
    expect(mistakeItems()).toEqual(['F# → Gと回答'])
  })

  test('和音の間違えた問題を「マイナー → メジャーと回答」と出す', () => {
    renderResult({ training: 'chord', records: [answer('chord', 'min', 'maj', 1)] })
    expect(mistakeItems()).toEqual(['マイナー → メジャーと回答'])
  })

  test('メロディの間違えた問題を「3 音 → ド・レ・ミと回答」と出す', () => {
    renderResult({
      training: 'melody',
      records: [melodyAnswer(3, 'C4,D4,E4', false, 1)],
    })
    expect(mistakeItems()).toEqual(['3 音 → ド・レ・ミと回答'])
  })

  test('メロディの回答の音名は CDE の表記の設定に従う', () => {
    renderResult({
      training: 'melody',
      notation: 'letter',
      records: [melodyAnswer(3, 'C4,D4,E4', false, 1)],
    })
    expect(mistakeItems()).toEqual(['3 音 → C・D・Eと回答'])
  })

  test('間違いが無いときは「間違えた問題はありません」と出す', () => {
    renderResult({
      records: [answer('interval', 'P5', 'P5', 1), answer('interval', 'P4', 'P4', 2)],
    })
    expect(screen.getByText('間違えた問題はありません')).toBeInTheDocument()
    expect(mistakeItems()).toEqual([])
  })

  test('全問不正解のときは正答率 0% と出す', () => {
    renderResult({ records: [answer('interval', 'M6', 'm6', 1)] })
    expect(summaryValue('正答数')).toBe('0 問')
    expect(summaryValue('正答率')).toBe('0%')
  })

  test('「もう一度」を押すと同じ練習の再開を求める', async () => {
    const user = userEvent.setup()
    const { onRetry, onHome } = renderResult({ records: [answer('interval', 'P5', 'P5', 1)] })
    await user.click(screen.getByRole('button', { name: 'もう一度' }))
    expect(onRetry).toHaveBeenCalled()
    expect(onHome).not.toHaveBeenCalled()
  })

  test('「ホームへ」を押すとホームへ戻る', async () => {
    const user = userEvent.setup()
    const { onRetry, onHome } = renderResult({ records: [answer('interval', 'P5', 'P5', 1)] })
    await user.click(screen.getByRole('button', { name: 'ホームへ' }))
    expect(onHome).toHaveBeenCalled()
    expect(onRetry).not.toHaveBeenCalled()
  })

  test('左上の「戻る」でもホームへ戻る', async () => {
    const user = userEvent.setup()
    const { onHome } = renderResult({ records: [] })
    await user.click(screen.getByRole('button', { name: '戻る' }))
    expect(onHome).toHaveBeenCalled()
  })
})
