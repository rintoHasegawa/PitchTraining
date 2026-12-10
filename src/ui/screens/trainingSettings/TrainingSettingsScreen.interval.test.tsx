import { screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, test } from 'vitest'

import { resetDatabaseForTest } from '../../../storage/database.ts'
import { saveSetting, trainingSettingKey } from '../../../storage/settings.ts'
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

describe('TrainingSettingsScreen（音程）', () => {
  test('初期値は SPEC_02 の「有効」の音程・上行・ふつう', async () => {
    renderSettings('interval')
    expect(await checkedLabels('出題する音程')).toEqual([
      '長 2 度',
      '長 3 度',
      '完全 4 度',
      '完全 5 度',
      '完全 8 度',
    ])
    expect(await checkedLabels('鳴らし方')).toEqual(['上行'])
    expect(await pressedLabel('音域')).toBe('ふつう（C3〜C5）')
    expect(await pressedLabel('音名の表示（回答後）')).toBe('表示する')
  })

  test('選択肢は 12 の音程・3 つの鳴らし方・3 つの音域', async () => {
    renderSettings('interval')
    expect(await optionLabels('出題する音程', 'checkbox')).toEqual([
      '短 2 度',
      '長 2 度',
      '短 3 度',
      '長 3 度',
      '完全 4 度',
      '増 4 度',
      '完全 5 度',
      '短 6 度',
      '長 6 度',
      '短 7 度',
      '長 7 度',
      '完全 8 度',
    ])
    expect(await optionLabels('鳴らし方', 'checkbox')).toEqual(['上行', '下行', '同時'])
    expect(await optionLabels('音域', 'button')).toEqual([
      '狭い（C4〜C5）',
      'ふつう（C3〜C5）',
      '広い（C2〜C6）',
    ])
  })

  test('出題する音程は 2 つ未満にできない', async () => {
    const { user } = renderSettings('interval')
    const field = await group('出題する音程')
    for (const name of ['長 2 度', '長 3 度', '完全 4 度']) {
      await user.click(within(field).getByRole('checkbox', { name }))
    }
    const fifth = within(field).getByRole('checkbox', { name: '完全 5 度' })
    const octave = within(field).getByRole('checkbox', { name: '完全 8 度' })
    expect(fifth).toBeDisabled()
    expect(octave).toBeDisabled()

    await user.click(fifth)
    expect(await checkedLabels('出題する音程')).toEqual(['完全 5 度', '完全 8 度'])
  })

  test('2 つちょうどのときも，外していない音程は選び足せる', async () => {
    const { user } = renderSettings('interval')
    const field = await group('出題する音程')
    for (const name of ['長 2 度', '長 3 度', '完全 4 度']) {
      await user.click(within(field).getByRole('checkbox', { name }))
    }
    const minorSecond = within(field).getByRole('checkbox', { name: '短 2 度' })
    expect(minorSecond).toBeEnabled()
    await user.click(minorSecond)
    expect(await checkedLabels('出題する音程')).toEqual(['短 2 度', '完全 5 度', '完全 8 度'])
    // 3 つになったので，また外せる
    expect(within(field).getByRole('checkbox', { name: '完全 5 度' })).toBeEnabled()
  })

  test('「2 つ以上選んでください」と添える', async () => {
    renderSettings('interval')
    const field = await group('出題する音程')
    expect(within(field).getByText('2 つ以上選んでください')).toBeInTheDocument()
  })

  test('鳴らし方は複数選べ，最後の 1 つは外せない', async () => {
    const { user } = renderSettings('interval')
    const field = await group('鳴らし方')
    expect(within(field).getByRole('checkbox', { name: '上行' })).toBeDisabled()
    await user.click(within(field).getByRole('checkbox', { name: '同時' }))
    expect(await checkedLabels('鳴らし方')).toEqual(['上行', '同時'])
    expect(within(field).getByRole('checkbox', { name: '上行' })).toBeEnabled()
  })

  test('変更は即時に保存され，開き直しても残る', async () => {
    const first = renderSettings('interval')
    await clickOption(first.user, '出題する音程', 'checkbox', '短 6 度')
    await clickOption(first.user, '鳴らし方', 'checkbox', '下行')
    await clickOption(first.user, '音域', 'button', '広い（C2〜C6）')

    reopen(first.unmount, 'interval')
    expect(await checkedLabels('出題する音程')).toEqual([
      '長 2 度',
      '長 3 度',
      '完全 4 度',
      '完全 5 度',
      '短 6 度',
      '完全 8 度',
    ])
    expect(await checkedLabels('鳴らし方')).toEqual(['上行', '下行'])
    expect(await pressedLabel('音域')).toBe('広い（C2〜C6）')
  })

  test('「初期設定に戻す」で初期値に戻り，開き直しても初期値のまま', async () => {
    const first = renderSettings('interval')
    await clickOption(first.user, '出題する音程', 'checkbox', '短 6 度')
    await clickOption(first.user, '音域', 'button', '狭い（C4〜C5）')
    await first.user.click(screen.getByRole('button', { name: '初期設定に戻す' }))
    expect(await checkedLabels('出題する音程')).not.toContain('短 6 度')
    expect(await pressedLabel('音域')).toBe('ふつう（C3〜C5）')

    reopen(first.unmount, 'interval')
    expect(await checkedLabels('出題する音程')).not.toContain('短 6 度')
    expect(await pressedLabel('音域')).toBe('ふつう（C3〜C5）')
  })

  test('保存された値が不正な項目は初期値で表示する', async () => {
    await saveSetting(trainingSettingKey('interval'), {
      intervals: ['m2'],
      directions: ['harmonic'],
      range: 'huge',
    })
    renderSettings('interval')
    expect(await checkedLabels('出題する音程')).toEqual([
      '長 2 度',
      '長 3 度',
      '完全 4 度',
      '完全 5 度',
      '完全 8 度',
    ])
    expect(await checkedLabels('鳴らし方')).toEqual(['同時'])
    expect(await pressedLabel('音域')).toBe('ふつう（C3〜C5）')
  })
})
