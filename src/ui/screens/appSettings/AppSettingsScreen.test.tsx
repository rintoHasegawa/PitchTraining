import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, test, vi } from 'vitest'

import { validateAppSettings } from '../../../quiz/appSettings.ts'
import type { AnswerRecord } from '../../../quiz/record.ts'
import { addAnswer, deleteAllAnswers, loadAnswers } from '../../../storage/answers.ts'
import { database, resetDatabaseForTest } from '../../../storage/database.ts'
import { APP_SETTING_KEY, loadSetting } from '../../../storage/settings.ts'
import { makeAnswerRecord } from '../../../test/answerRecord.ts'
import { useStoredSetting } from '../../hooks/useStoredSetting.ts'
import { AppSettingsScreen } from './AppSettingsScreen.tsx'

type StoredAppSettingsProps = {
  readonly onDeleteAllRecords?: () => Promise<void>
}

/** App と同じく，保存した設定を読み込んで変更をその場で保存する形で画面を出す */
function StoredAppSettings({ onDeleteAllRecords = deleteAllAnswers }: StoredAppSettingsProps) {
  const setting = useStoredSetting(APP_SETTING_KEY, validateAppSettings)
  if (setting.value === null) return null
  return (
    <AppSettingsScreen
      settings={setting.value}
      hasSaveError={setting.hasSaveError}
      onChange={setting.change}
      onDeleteAllRecords={onDeleteAllRecords}
      onBack={() => undefined}
    />
  )
}

function renderStored(props: StoredAppSettingsProps = {}) {
  const view = render(<StoredAppSettings {...props} />)
  return { user: userEvent.setup(), unmount: view.unmount }
}

async function optionGroup(name: string): Promise<HTMLElement> {
  return screen.findByRole('group', { name })
}

async function pressedLabel(groupName: string): Promise<string> {
  const pressed = within(await optionGroup(groupName)).getAllByRole('button', { pressed: true })
  expect(pressed).toHaveLength(1)
  return pressed[0].textContent ?? ''
}

function answer(answeredAt: number): AnswerRecord {
  return makeAnswerRecord({ answeredAt })
}

beforeEach(async () => {
  await resetDatabaseForTest()
})

describe('AppSettingsScreen', () => {
  test('画面の見出しは「アプリの設定」', async () => {
    renderStored()
    expect(
      await screen.findByRole('heading', { level: 1, name: 'アプリの設定' }),
    ).toBeInTheDocument()
  })

  test('「戻る」を押すとホームへ戻る', async () => {
    const onBack = vi.fn()
    const user = userEvent.setup()
    render(
      <AppSettingsScreen
        settings={{ notation: 'solfege', autoAdvance: true }}
        onChange={() => undefined}
        onDeleteAllRecords={() => Promise.resolve()}
        onBack={onBack}
      />,
    )
    await user.click(screen.getByRole('button', { name: '戻る' }))
    expect(onBack).toHaveBeenCalled()
  })

  test('初期値は音名の表記がドレミ，正解時に自動で次へがオン', async () => {
    renderStored()
    expect(await pressedLabel('音名の表記')).toBe('ドレミ')
    expect(await pressedLabel('正解時に自動で次へ')).toBe('オン')
  })

  test('音名の表記を CDE に変えると即時に保存され，開き直しても残る', async () => {
    const first = renderStored()
    await first.user.click(
      within(await optionGroup('音名の表記')).getByRole('button', { name: 'CDE' }),
    )
    expect(await pressedLabel('音名の表記')).toBe('CDE')
    await vi.waitFor(async () =>
      expect((await loadSetting(APP_SETTING_KEY, validateAppSettings)).notation).toBe('letter'),
    )

    first.unmount()
    renderStored()
    expect(await pressedLabel('音名の表記')).toBe('CDE')
    // 他の項目は変わらない
    expect(await pressedLabel('正解時に自動で次へ')).toBe('オン')
  })

  test('正解時に自動で次へをオフにすると即時に保存され，開き直しても残る', async () => {
    const first = renderStored()
    await first.user.click(
      within(await optionGroup('正解時に自動で次へ')).getByRole('button', { name: 'オフ' }),
    )
    expect(await pressedLabel('正解時に自動で次へ')).toBe('オフ')

    first.unmount()
    renderStored()
    expect(await pressedLabel('正解時に自動で次へ')).toBe('オフ')
    expect(await pressedLabel('音名の表記')).toBe('ドレミ')
  })

  test('設定を保存できなかったときは「設定を保存できませんでした」と出す', () => {
    render(
      <AppSettingsScreen
        settings={{ notation: 'letter', autoAdvance: true }}
        hasSaveError
        onChange={() => undefined}
        onDeleteAllRecords={() => Promise.resolve()}
        onBack={() => undefined}
      />,
    )
    const alert = screen.getByRole('alert')
    expect(alert).toHaveTextContent('設定を保存できませんでした')
    expect(alert).toHaveTextContent('アプリを再読み込み')
    // 変更後の値はそのまま表示する
    expect(screen.getByRole('button', { name: 'CDE' })).toHaveAttribute('aria-pressed', 'true')
  })

  test('保存に失敗していないときは知らせを出さない', async () => {
    renderStored()
    await optionGroup('音名の表記')
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  describe('記録の削除', () => {
    test('「すべての成績を削除」を押すと，すぐには消さずに確認を出す', async () => {
      await addAnswer(answer(1))
      const { user } = renderStored()
      await user.click(await screen.findByRole('button', { name: 'すべての成績を削除' }))

      const dialog = screen.getByRole('alertdialog', { name: 'すべての成績を削除しますか？' })
      expect(within(dialog).getByRole('button', { name: '削除する' })).toBeInTheDocument()
      expect(within(dialog).getByRole('button', { name: 'やめる' })).toBeInTheDocument()
      expect(await loadAnswers()).toHaveLength(1)
    })

    test('「やめる」を押すと確認を閉じ，記録は残る', async () => {
      await addAnswer(answer(1))
      const { user } = renderStored()
      await user.click(await screen.findByRole('button', { name: 'すべての成績を削除' }))
      await user.click(screen.getByRole('button', { name: 'やめる' }))

      expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'すべての成績を削除' })).toBeInTheDocument()
      expect(await loadAnswers()).toHaveLength(1)
    })

    test('「削除する」を押すとすべての成績を削除し，削除したことを知らせる', async () => {
      await addAnswer(answer(1))
      await addAnswer({ ...answer(2), training: 'melody', questionKey: 'len3' })
      const { user } = renderStored()
      await user.click(await screen.findByRole('button', { name: 'すべての成績を削除' }))
      await user.click(screen.getByRole('button', { name: '削除する' }))

      expect(await screen.findByRole('status')).toHaveTextContent('すべての成績を削除しました')
      expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
      expect(await loadAnswers()).toEqual([])
    })

    test('記録を削除しても設定は消えない', async () => {
      const { user } = renderStored()
      await user.click(within(await optionGroup('音名の表記')).getByRole('button', { name: 'CDE' }))
      await user.click(screen.getByRole('button', { name: 'すべての成績を削除' }))
      await user.click(screen.getByRole('button', { name: '削除する' }))
      await screen.findByRole('status')
      expect((await loadSetting(APP_SETTING_KEY, validateAppSettings)).notation).toBe('letter')
    })

    test('削除できなかったときは知らせ，もう一度削除を始められる', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => undefined)
      await addAnswer(answer(1))
      const { user } = renderStored()
      await user.click(await screen.findByRole('button', { name: 'すべての成績を削除' }))
      // 端末の環境による失敗の代わりに，データベースを閉じて削除を失敗させる
      database.close()
      try {
        await user.click(screen.getByRole('button', { name: '削除する' }))
        const alert = await screen.findByRole('alert')
        expect(alert).toHaveTextContent('成績を削除できませんでした．もう一度お試しください')
        expect(screen.queryByRole('status')).not.toBeInTheDocument()
        expect(screen.getByRole('button', { name: 'すべての成績を削除' })).toBeEnabled()
      } finally {
        vi.mocked(console.error).mockRestore()
      }
    })

    test('削除の途中は確認のボタンを押せない', async () => {
      const user = userEvent.setup()
      // 削除が終わらない状態を作る
      render(
        <AppSettingsScreen
          settings={{ notation: 'solfege', autoAdvance: true }}
          onChange={() => undefined}
          onDeleteAllRecords={() => new Promise<void>(() => undefined)}
          onBack={() => undefined}
        />,
      )
      await user.click(screen.getByRole('button', { name: 'すべての成績を削除' }))
      await user.click(screen.getByRole('button', { name: '削除する' }))
      expect(screen.getByRole('button', { name: '削除する' })).toBeDisabled()
      expect(screen.getByRole('button', { name: 'やめる' })).toBeDisabled()
    })
  })

  test('版数としてビルドした日時とコミットの短縮 ID を出す', async () => {
    renderStored()
    const heading = await screen.findByRole('heading', { level: 2, name: '版数' })
    const section = heading.parentElement
    if (section === null) throw new Error('版数の項目がありません')
    expect(section).toHaveTextContent(
      /版数\d{4}-\d{2}-\d{2} \d{2}:\d{2}（([0-9a-f]{7,}|unknown)）$/,
    )
  })
})
