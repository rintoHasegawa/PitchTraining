// 設定項目の選択肢の並びと「最後の 1 つは外せない」の特性化テスト（現状の挙動を固定する）

import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, test, vi } from 'vitest'

import type { Training } from '../../../quiz/record.ts'
import { resetDatabaseForTest } from '../../../storage/database.ts'
import { TrainingSettingsScreen } from './TrainingSettingsScreen.tsx'

function renderSettings(training: Training) {
  render(<TrainingSettingsScreen training={training} notation="solfege" onBack={vi.fn()} />)
  return { user: userEvent.setup() }
}

async function buttonLabels(groupName: string): Promise<string[]> {
  const field = await screen.findByRole('group', { name: groupName })
  return within(field)
    .getAllByRole('button')
    .map((button) => button.textContent ?? '')
}

async function checkbox(groupName: string, name: string): Promise<HTMLElement> {
  const field = await screen.findByRole('group', { name: groupName })
  return within(field).getByRole('checkbox', { name })
}

beforeEach(async () => {
  await resetDatabaseForTest()
})

describe('TrainingSettingsScreen の選択肢の並びと下限', () => {
  describe('真偽の項目は「はい」側を先に並べる', () => {
    test('音程: 音名の表示（回答後）', async () => {
      renderSettings('interval')
      expect(await buttonLabels('音名の表示（回答後）')).toEqual(['表示する', '表示しない'])
    })

    test('単音: 基準音', async () => {
      renderSettings('note')
      expect(await buttonLabels('基準音')).toEqual(['あり', 'なし'])
    })

    test('和音: 構成音の表示（回答後）', async () => {
      renderSettings('chord')
      expect(await buttonLabels('構成音の表示（回答後）')).toEqual(['表示する', '表示しない'])
    })

    test('メロディ: 最初の音を表示', async () => {
      renderSettings('melody')
      expect(await buttonLabels('最初の音を表示')).toEqual(['する', 'しない'])
    })
  })

  describe('鳴らし方は最後の 1 つを外せず，注意書きは出さない', () => {
    test('音程', async () => {
      const { user } = renderSettings('interval')
      expect(await checkbox('鳴らし方', '上行')).toBeDisabled()
      expect(await checkbox('鳴らし方', '下行')).toBeEnabled()

      await user.click(await checkbox('鳴らし方', '下行'))
      expect(await checkbox('鳴らし方', '上行')).toBeEnabled()
      expect(await checkbox('鳴らし方', '下行')).toBeEnabled()

      await user.click(await checkbox('鳴らし方', '上行'))
      expect(await checkbox('鳴らし方', '上行')).not.toBeChecked()
      expect(await checkbox('鳴らし方', '下行')).toBeChecked()
      expect(await checkbox('鳴らし方', '下行')).toBeDisabled()

      const field = await screen.findByRole('group', { name: '鳴らし方' })
      expect(within(field).queryByText(/つ以上選んでください/)).not.toBeInTheDocument()
    })

    test('和音', async () => {
      const { user } = renderSettings('chord')
      expect(await checkbox('鳴らし方', '同時')).toBeDisabled()
      expect(await checkbox('鳴らし方', '分散')).toBeEnabled()

      await user.click(await checkbox('鳴らし方', '分散'))
      expect(await checkbox('鳴らし方', '同時')).toBeEnabled()
      expect(await checkbox('鳴らし方', '分散')).toBeEnabled()

      await user.click(await checkbox('鳴らし方', '同時'))
      expect(await checkbox('鳴らし方', '同時')).not.toBeChecked()
      expect(await checkbox('鳴らし方', '分散')).toBeChecked()
      expect(await checkbox('鳴らし方', '分散')).toBeDisabled()

      const field = await screen.findByRole('group', { name: '鳴らし方' })
      expect(within(field).queryByText(/つ以上選んでください/)).not.toBeInTheDocument()
    })
  })
})
