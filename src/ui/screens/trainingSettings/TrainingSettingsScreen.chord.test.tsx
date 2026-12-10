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

describe('TrainingSettingsScreen（和音）', () => {
  test('初期値は SPEC_02 の「有効」の和音・同時・基本形のみ・ふつう', async () => {
    renderSettings('chord')
    expect(await checkedLabels('出題する和音')).toEqual([
      'メジャー（M）',
      'マイナー（m）',
      'ディミニッシュ（dim）',
      'オーギュメント（aug）',
    ])
    expect(await checkedLabels('鳴らし方')).toEqual(['同時'])
    expect(await pressedLabel('転回形')).toBe('基本形のみ')
    expect(await pressedLabel('根音の音域')).toBe('ふつう（C3〜B4）')
    expect(await pressedLabel('構成音の表示（回答後）')).toBe('表示する')
  })

  test('和音は短縮形を併記し，根音の音域に「広い」は無い', async () => {
    renderSettings('chord')
    expect(await optionLabels('出題する和音', 'checkbox')).toContain('マイナーセブンス（m7）')
    expect(await optionLabels('鳴らし方', 'checkbox')).toEqual(['同時', '分散'])
    expect(await optionLabels('転回形', 'button')).toEqual(['基本形のみ', '転回形を含む'])
    expect(await optionLabels('根音の音域', 'button')).toEqual([
      '狭い（C4〜B4）',
      'ふつう（C3〜B4）',
    ])
  })

  test('出題する和音は 2 つ未満にできない', async () => {
    const { user } = renderSettings('chord')
    const field = await group('出題する和音')
    await user.click(within(field).getByRole('checkbox', { name: 'メジャー（M）' }))
    await user.click(within(field).getByRole('checkbox', { name: 'マイナー（m）' }))
    expect(within(field).getByRole('checkbox', { name: 'ディミニッシュ（dim）' })).toBeDisabled()
    expect(within(field).getByRole('checkbox', { name: 'オーギュメント（aug）' })).toBeDisabled()
  })

  test('変更は即時に保存され，開き直しても残る', async () => {
    const first = renderSettings('chord')
    await clickOption(first.user, '鳴らし方', 'checkbox', '分散')
    await clickOption(first.user, '転回形', 'button', '転回形を含む')

    await clickOption(first.user, '構成音の表示（回答後）', 'button', '表示しない')

    reopen(first.unmount, 'chord')
    expect(await checkedLabels('鳴らし方')).toEqual(['同時', '分散'])
    expect(await pressedLabel('転回形')).toBe('転回形を含む')
    expect(await pressedLabel('構成音の表示（回答後）')).toBe('表示しない')
  })
})
