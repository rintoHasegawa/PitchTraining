import { screen } from '@testing-library/react'
import { beforeEach, describe, expect, test } from 'vitest'

import { resetDatabaseForTest } from '../../../storage/database.ts'
import {
  renderSettings,
  group,
  clickOption,
  pressedLabel,
} from '../../../test/trainingSettingsScreen.tsx'

beforeEach(async () => {
  await resetDatabaseForTest()
})

describe('TrainingSettingsScreen', () => {
  test('画面名に練習の種類を出す', async () => {
    renderSettings('chord')
    expect(screen.getByRole('heading', { level: 1, name: '和音の設定' })).toBeInTheDocument()
    await group('出題する和音')
  })

  test('「戻る」を押すと前の画面へ戻る', async () => {
    const { onBack, user } = renderSettings('interval')
    await group('出題する音程')
    await user.click(screen.getByRole('button', { name: '戻る' }))
    expect(onBack).toHaveBeenCalled()
  })

  test('保存ボタンは置かず，「初期設定に戻す」を置く', async () => {
    renderSettings('interval')
    await group('出題する音程')
    expect(screen.queryByRole('button', { name: /保存/ })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: '初期設定に戻す' })).toBeInTheDocument()
  })
  test('練習の種類ごとに別々に保存する', async () => {
    const first = renderSettings('interval')
    await clickOption(first.user, '音域', 'button', '広い（C2〜C6）')
    first.unmount()

    renderSettings('note')
    expect(await pressedLabel('音域')).toBe('狭い（C4〜B4）')
  })
})
