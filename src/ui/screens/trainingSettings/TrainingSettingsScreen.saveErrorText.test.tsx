// 設定を保存できなかったときの知らせの文面（error-handling「画面での扱い」）を全文で固定する．
// 保存できなかった値はアプリを開いている間（モジュールの中）に残るため，他のテストと分けたファイルにする

import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'

import { database, resetDatabaseForTest } from '../../../storage/database.ts'
import { TrainingSettingsScreen } from './TrainingSettingsScreen.tsx'

beforeEach(async () => {
  await resetDatabaseForTest()
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
})

afterEach(async () => {
  vi.mocked(console.error).mockRestore()
  await resetDatabaseForTest()
})

describe('TrainingSettingsScreen（保存の失敗の文面）', () => {
  test('何が起きたかと，すべきことを 1 つの知らせに 2 段落で，画面名の見出しの直後に出す', async () => {
    const user = userEvent.setup()
    render(<TrainingSettingsScreen training="melody" notation="solfege" onBack={() => undefined} />)
    const lengthField = await screen.findByRole('group', { name: '音の数' })

    // 端末の環境による失敗の代わりに，データベースを閉じて保存を失敗させる
    database.close()
    await user.click(within(lengthField).getByRole('button', { name: '6 音' }))

    const alert = await screen.findByRole('alert')
    expect(screen.getAllByRole('alert')).toHaveLength(1)
    const paragraphs = Array.from(alert.children)
    expect(paragraphs.map((paragraph) => paragraph.tagName)).toEqual(['P', 'P'])
    expect(paragraphs.map((paragraph) => paragraph.textContent)).toEqual([
      '設定を保存できませんでした',
      '変更はアプリを閉じるまでの練習には反映されます．残すには，アプリを再読み込みしてもう一度変更してください',
    ])
    const header = screen.getByRole('heading', { level: 1 }).parentElement
    expect(header?.nextElementSibling).toBe(alert)
  })
})
