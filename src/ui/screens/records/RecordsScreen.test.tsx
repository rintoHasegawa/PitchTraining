import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'

import type { AnswerRecord, Training } from '../../../quiz/record.ts'
import { addAnswer } from '../../../storage/answers.ts'
import { database, resetDatabaseForTest } from '../../../storage/database.ts'
import { saveAppSettings } from '../../../storage/settings.ts'
import { RecordsScreen } from './RecordsScreen.tsx'

// 日時はすべて端末の現地時刻で組み立てる（どのタイムゾーンで実行しても同じ意味になる）
function local(year: number, month: number, day: number, hour = 0, minute = 0): number {
  return new Date(year, month - 1, day, hour, minute).getTime()
}

// 現在時刻: 2026 年 12 月 10 日 8:30（現地時刻）
const NOW = local(2026, 12, 10, 8, 30)
const TODAY = local(2026, 12, 10, 7, 0)

async function addRecords(
  training: Training,
  questionKey: string,
  answers: readonly { readonly answerKey: string; readonly answeredAt?: number }[],
) {
  for (const { answerKey, answeredAt = TODAY } of answers) {
    const record: AnswerRecord = {
      answeredAt,
      sessionId: 's1',
      training,
      questionKey,
      answerKey,
      correct: training === 'melody' ? answerKey === 'ok' : answerKey === questionKey,
      detail: {},
    }
    await addAnswer(record)
  }
}

function repeat(answerKey: string, count: number, answeredAt = TODAY) {
  return Array.from({ length: count }, () => ({ answerKey, answeredAt }))
}

function renderRecords() {
  const onBack = vi.fn()
  render(<RecordsScreen onBack={onBack} />)
  return { onBack, user: userEvent.setup() }
}

/** 「累計」「直近 7 日」のカードの中身 */
async function accuracyCard(label: string): Promise<HTMLElement> {
  const heading = await screen.findByRole('heading', { level: 3, name: label })
  const card = heading.parentElement
  if (card === null) throw new Error(`${label} のカードがありません`)
  return card
}

async function keyRows(): Promise<string[]> {
  const section = await screen.findByRole('region', { name: '問題の種類ごとの正答率' })
  return within(section)
    .getAllByRole('listitem')
    .map((item) => item.textContent ?? '')
}

async function trendRows(): Promise<HTMLElement[]> {
  const section = await screen.findByRole('region', { name: '日ごとの正答率（直近 14 日）' })
  return within(section).getAllByRole('listitem')
}

beforeEach(async () => {
  await resetDatabaseForTest()
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(NOW)
})

afterEach(() => {
  vi.useRealTimers()
})

describe('RecordsScreen', () => {
  test('最初は音程のタブを選んでいる', async () => {
    renderRecords()
    expect(screen.getByRole('tab', { name: '音程' })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByRole('tab', { name: '和音' })).toHaveAttribute('aria-selected', 'false')
    expect(await screen.findByText('まだ記録がありません')).toBeInTheDocument()
  })

  test('4 種類の練習のタブを並べる', () => {
    renderRecords()
    expect(screen.getAllByRole('tab').map((tab) => tab.textContent)).toEqual([
      '音程',
      '単音',
      '和音',
      'メロディ',
    ])
  })

  test('記録が無い練習は「まだ記録がありません」と出す', async () => {
    await addRecords('interval', 'P5', repeat('P5', 3))
    const { user } = renderRecords()
    await screen.findByRole('heading', { level: 3, name: '累計' })
    await user.click(screen.getByRole('tab', { name: '和音' }))
    expect(await screen.findByText('まだ記録がありません')).toBeInTheDocument()
  })

  test('タブを切り替えると，その練習の記録だけを出す', async () => {
    await addRecords('interval', 'P5', repeat('P5', 5))
    await addRecords('chord', 'min', repeat('maj', 5))
    const { user } = renderRecords()
    expect(await keyRows()).toEqual(['完全 5 度: 100%5 回'])

    await user.click(screen.getByRole('tab', { name: '和音' }))
    expect(screen.getByRole('tab', { name: '和音' })).toHaveAttribute('aria-selected', 'true')
    expect(await screen.findByText(/^マイナー: 0%/)).toBeInTheDocument()
    expect(screen.queryByText(/完全 5 度/)).not.toBeInTheDocument()
  })

  test('累計と直近 7 日の回答数・正答率を出す', async () => {
    // 7 日より前（12/3 23:59）の回答は累計だけに入る
    await addRecords('interval', 'P5', repeat('P4', 2, local(2026, 12, 3, 23, 59)))
    // 直近 7 日の始まり（12/4 0:00）の回答は直近 7 日に入る
    await addRecords('interval', 'P5', repeat('P5', 1, local(2026, 12, 4, 0, 0)))
    await addRecords('interval', 'P5', repeat('P5', 3))
    renderRecords()

    const total = await accuracyCard('累計')
    expect(total).toHaveTextContent('67%')
    expect(total).toHaveTextContent('6 問')

    const recent = await accuracyCard('直近 7 日')
    expect(recent).toHaveTextContent('100%')
    expect(recent).toHaveTextContent('4 問')
  })

  test('日ごとの正答率を直近 14 日分，古い日から順に出す', async () => {
    await addRecords('interval', 'P5', repeat('P5', 1))
    renderRecords()
    const rows = await trendRows()
    expect(rows).toHaveLength(14)
    expect(rows[0]).toHaveTextContent(/^11\/27/)
    expect(rows[13]).toHaveTextContent(/^12\/10/)
  })

  test('日ごとの推移は回答のあった日に正答率と回答数，無い日に「—」を出す', async () => {
    await addRecords('interval', 'P5', [
      { answerKey: 'P5', answeredAt: local(2026, 12, 9, 23, 59) },
      { answerKey: 'P4', answeredAt: local(2026, 12, 9, 12, 0) },
    ])
    await addRecords('interval', 'P5', repeat('P5', 1, local(2026, 12, 10, 0, 0)))
    renderRecords()
    const rows = await trendRows()
    expect(rows[12]).toHaveTextContent('12/950%（2 問）')
    expect(rows[13]).toHaveTextContent('12/10100%（1 問）')
    expect(rows[11]).toHaveTextContent('12/8—')
    expect(rows[11]).not.toHaveTextContent('問')
  })

  test('14 日より前の回答は日ごとの推移に出さない', async () => {
    await addRecords('interval', 'P5', repeat('P5', 1, local(2026, 11, 26, 23, 59)))
    renderRecords()
    const rows = await trendRows()
    expect(rows.every((row) => row.textContent?.includes('—'))).toBe(true)
  })

  test('問題の種類ごとの正答率を低い順に並べ，最も多く取り違えた相手を出す', async () => {
    await addRecords('interval', 'P5', repeat('P5', 5))
    await addRecords('interval', 'm6', [...repeat('m6', 2), ...repeat('M6', 2), ...repeat('P5', 1)])
    await addRecords('interval', 'P4', [...repeat('P4', 4), ...repeat('P5', 1)])
    renderRecords()
    expect(await keyRows()).toEqual([
      '短 6 度: 40%（長 6 度と混同）5 回',
      '完全 4 度: 80%（完全 5 度と混同）5 回',
      '完全 5 度: 100%5 回',
    ])
  })

  test('回答数が 5 回未満の種類は正答率を「—」とし，末尾に並べる', async () => {
    await addRecords('interval', 'M3', repeat('M3', 4))
    await addRecords('interval', 'P5', [...repeat('P5', 4), ...repeat('P4', 1)])
    renderRecords()
    const rows = await keyRows()
    expect(rows).toHaveLength(2)
    expect(rows[0]).toBe('完全 5 度: 80%（完全 4 度と混同）5 回')
    expect(rows[1]).toMatch(/^長 3 度: —/)
    expect(rows[1]).toMatch(/4 回$/)
  })

  test('単音の種類と混同の相手は音名の表記の設定に従う', async () => {
    await saveAppSettings({ notation: 'letter', autoAdvance: true })
    await addRecords('note', 'F#', [...repeat('F#', 2), ...repeat('G', 3)])
    const { user } = renderRecords()
    await user.click(screen.getByRole('tab', { name: '単音' }))
    expect(await keyRows()).toEqual(['F#: 40%（Gと混同）5 回'])
  })

  test('単音はドレミの表記が初期値', async () => {
    await addRecords('note', 'F#', [...repeat('F#', 2), ...repeat('G', 3)])
    const { user } = renderRecords()
    await user.click(screen.getByRole('tab', { name: '単音' }))
    expect(await keyRows()).toEqual(['ファ#: 40%（ソと混同）5 回'])
  })

  test('メロディは音の数ごとの行になり，取り違えた相手を出さない', async () => {
    await addRecords('melody', 'len3', [...repeat('ok', 2), ...repeat('C4,D4,E4', 3)])
    await addRecords('melody', 'len4', repeat('ok', 5))
    const { user } = renderRecords()
    await user.click(screen.getByRole('tab', { name: 'メロディ' }))
    const rows = await keyRows()
    expect(rows).toEqual(['3 音: 40%5 回', '4 音: 100%5 回'])
    expect(rows.join('')).not.toContain('混同')
  })

  test('記録を読み込めなかったときは，すべきことを添えて知らせる', async () => {
    // 端末の環境による失敗の代わりに，データベースを閉じて読み込みを失敗させる
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    database.close()
    try {
      renderRecords()
      const alert = await screen.findByRole('alert')
      expect(alert).toHaveTextContent('記録を読み込めませんでした')
      expect(alert).toHaveTextContent('アプリを再読み込みしてから，もう一度開いてください')
    } finally {
      vi.mocked(console.error).mockRestore()
      await resetDatabaseForTest()
    }
  })

  test('「戻る」を押すとホームへ戻る', async () => {
    const { onBack, user } = renderRecords()
    await user.click(screen.getByRole('button', { name: '戻る' }))
    expect(onBack).toHaveBeenCalled()
  })
})
