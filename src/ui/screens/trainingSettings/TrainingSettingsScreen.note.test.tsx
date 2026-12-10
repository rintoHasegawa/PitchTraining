import { within } from '@testing-library/react'
import { beforeEach, describe, expect, test } from 'vitest'

import { resetDatabaseForTest } from '../../../storage/database.ts'
import {
  renderSettings,
  reopen,
  group,
  clickOption,
  checkedLabels,
  optionLabels,
  pressedLabel,
} from '../../../test/trainingSettingsScreen.tsx'

beforeEach(async () => {
  await resetDatabaseForTest()
})

describe('TrainingSettingsScreen（単音）', () => {
  test('初期値は白鍵の 7 音・基準音あり・狭い', async () => {
    renderSettings('note')
    expect(await checkedLabels('出題する音')).toEqual(['ド', 'レ', 'ミ', 'ファ', 'ソ', 'ラ', 'シ'])
    expect(await pressedLabel('基準音')).toBe('あり')
    expect(await pressedLabel('音域')).toBe('狭い（C4〜B4）')
  })

  test('出題する音は 12 音をドレミの表記で並べる', async () => {
    renderSettings('note', 'solfege')
    expect(await optionLabels('出題する音', 'checkbox')).toEqual([
      'ド',
      'ド#',
      'レ',
      'レ#',
      'ミ',
      'ファ',
      'ファ#',
      'ソ',
      'ソ#',
      'ラ',
      'ラ#',
      'シ',
    ])
  })

  test('出題する音は CDE の表記の設定に従う', async () => {
    renderSettings('note', 'letter')
    expect(await optionLabels('出題する音', 'checkbox')).toEqual([
      'C',
      'C#',
      'D',
      'D#',
      'E',
      'F',
      'F#',
      'G',
      'G#',
      'A',
      'A#',
      'B',
    ])
  })

  test('音域の選択肢は SPEC_02 のとおり', async () => {
    renderSettings('note')
    expect(await optionLabels('音域', 'button')).toEqual([
      '狭い（C4〜B4）',
      'ふつう（C3〜B4）',
      '広い（C2〜B5）',
    ])
  })

  test('出題する音は 2 つ未満にできない', async () => {
    const { user } = renderSettings('note')
    const field = await group('出題する音')
    for (const name of ['ド', 'レ', 'ミ', 'ファ', 'ソ']) {
      await user.click(within(field).getByRole('checkbox', { name }))
    }
    expect(within(field).getByRole('checkbox', { name: 'ラ' })).toBeDisabled()
    expect(within(field).getByRole('checkbox', { name: 'シ' })).toBeDisabled()
    await user.click(within(field).getByRole('checkbox', { name: 'ラ' }))
    expect(await checkedLabels('出題する音')).toEqual(['ラ', 'シ'])
  })

  test('変更は即時に保存され，開き直しても残る', async () => {
    const first = renderSettings('note')
    await clickOption(first.user, '出題する音', 'checkbox', 'ド#')
    await clickOption(first.user, '基準音', 'button', 'なし')

    reopen(first.unmount, 'note')
    expect(await checkedLabels('出題する音')).toContain('ド#')
    expect(await pressedLabel('基準音')).toBe('なし')
  })
})
