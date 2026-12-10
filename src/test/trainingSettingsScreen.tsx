// 練習の設定画面のテストで共有する補助関数（画面を開く・設定項目の選択肢を読む・押す）
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, vi } from 'vitest'

import type { NoteNotation } from '../quiz/music/note.ts'
import type { Training } from '../quiz/record.ts'
import { TrainingSettingsScreen } from '../ui/screens/trainingSettings/TrainingSettingsScreen.tsx'

export function renderSettings(training: Training, notation: NoteNotation = 'solfege') {
  const onBack = vi.fn()
  const view = render(
    <TrainingSettingsScreen training={training} notation={notation} onBack={onBack} />,
  )
  return { onBack, user: userEvent.setup(), unmount: view.unmount }
}

/** 画面を閉じて開き直す（保存した設定が読み込まれるか確かめる） */
export function reopen(
  unmount: () => void,
  training: Training,
  notation: NoteNotation = 'solfege',
): ReturnType<typeof renderSettings> {
  unmount()
  return renderSettings(training, notation)
}

export async function group(name: string): Promise<HTMLElement> {
  return screen.findByRole('group', { name })
}

export type User = ReturnType<typeof userEvent.setup>

/** 設定項目（グループ）の中の選択肢を 1 つ押す */
export async function clickOption(
  user: User,
  groupName: string,
  role: 'checkbox' | 'button',
  name: string,
): Promise<void> {
  await user.click(within(await group(groupName)).getByRole(role, { name }))
}

export async function checkedLabels(groupName: string): Promise<string[]> {
  const field = await group(groupName)
  return within(field)
    .getAllByRole('checkbox')
    .filter((checkbox) => (checkbox as HTMLInputElement).checked)
    .map((checkbox) => checkbox.closest('label')?.textContent ?? '')
}

export async function optionLabels(
  groupName: string,
  role: 'checkbox' | 'button',
): Promise<string[]> {
  const field = await group(groupName)
  return within(field)
    .getAllByRole(role)
    .map((element) =>
      role === 'checkbox' ? (element.closest('label')?.textContent ?? '') : element.textContent,
    )
    .map((label) => label ?? '')
}

export async function pressedLabel(groupName: string): Promise<string> {
  const field = await group(groupName)
  const pressed = within(field).getAllByRole('button', { pressed: true })
  expect(pressed).toHaveLength(1)
  return pressed[0].textContent ?? ''
}
