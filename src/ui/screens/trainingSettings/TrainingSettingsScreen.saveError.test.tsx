// 設定を保存できなかったときの扱い（error-handling「画面での扱い」）．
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

describe('TrainingSettingsScreen（保存の失敗）', () => {
  test('保存できなかったときは知らせ，変更後の値はそのまま表示し，開き直しても使う', async () => {
    const user = userEvent.setup()
    const first = render(
      <TrainingSettingsScreen training="melody" notation="solfege" onBack={() => undefined} />,
    )
    const lengthField = await screen.findByRole('group', { name: '音の数' })
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()

    // 端末の環境による失敗の代わりに，データベースを閉じて保存を失敗させる
    database.close()
    await user.click(within(lengthField).getByRole('button', { name: '6 音' }))

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('設定を保存できませんでした')
    // すべきことを添え，技術的な内容は出さない
    expect(alert).toHaveTextContent('アプリを再読み込み')
    expect(alert).not.toHaveTextContent(/Dexie|Error|closed/i)
    expect(within(lengthField).getByRole('button', { name: '6 音' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )

    // アプリを閉じるまでは変更後の値を使う（データベースには残っていない）
    first.unmount()
    await resetDatabaseForTest()
    render(<TrainingSettingsScreen training="melody" notation="solfege" onBack={() => undefined} />)
    const reopened = await screen.findByRole('group', { name: '音の数' })
    expect(within(reopened).getByRole('button', { name: '6 音' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
  })

  test('次の変更を保存できたら知らせを消す', async () => {
    const user = userEvent.setup()
    render(<TrainingSettingsScreen training="chord" notation="solfege" onBack={() => undefined} />)
    const field = await screen.findByRole('group', { name: '転回形' })

    database.close()
    await user.click(within(field).getByRole('button', { name: '転回形を含む' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('設定を保存できませんでした')

    await resetDatabaseForTest()
    await user.click(within(field).getByRole('button', { name: '基本形のみ' }))
    await vi.waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument())
  })
})
