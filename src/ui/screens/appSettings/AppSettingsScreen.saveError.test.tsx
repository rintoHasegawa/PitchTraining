// 設定を保存できなかったときの知らせの文面（error-handling「画面での扱い」）を全文で固定する

import { render, screen } from '@testing-library/react'
import { describe, expect, test } from 'vitest'

import { AppSettingsScreen } from './AppSettingsScreen.tsx'

describe('AppSettingsScreen（保存の失敗の文面）', () => {
  test('何が起きたかと，すべきことを 1 つの知らせに 2 段落で出す', () => {
    render(
      <AppSettingsScreen
        settings={{ notation: 'solfege', autoAdvance: true }}
        hasSaveError
        onChange={() => undefined}
        onDeleteAllRecords={() => Promise.resolve()}
        onBack={() => undefined}
      />,
    )
    const alerts = screen.getAllByRole('alert')
    expect(alerts).toHaveLength(1)
    const paragraphs = Array.from(alerts[0].children)
    expect(paragraphs.map((paragraph) => paragraph.tagName)).toEqual(['P', 'P'])
    expect(paragraphs.map((paragraph) => paragraph.textContent)).toEqual([
      '設定を保存できませんでした',
      '変更はアプリを閉じるまでの練習には反映されます．残すには，アプリを再読み込みしてもう一度変更してください',
    ])
  })

  test('知らせは画面名の見出しの直後に出す', () => {
    render(
      <AppSettingsScreen
        settings={{ notation: 'solfege', autoAdvance: true }}
        hasSaveError
        onChange={() => undefined}
        onDeleteAllRecords={() => Promise.resolve()}
        onBack={() => undefined}
      />,
    )
    const header = screen.getByRole('heading', { level: 1, name: 'アプリの設定' }).parentElement
    expect(header?.nextElementSibling).toBe(screen.getByRole('alert'))
  })
})
