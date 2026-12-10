import { screen } from '@testing-library/react'
import { beforeEach, describe, expect, test } from 'vitest'

import { resetDatabaseForTest } from '../../../storage/database.ts'
import { saveSetting, trainingSettingKey } from '../../../storage/settings.ts'
import {
  renderSettings,
  reopen,
  clickOption,
  optionLabels,
  pressedLabel,
} from '../../../test/trainingSettingsScreen.tsx'

beforeEach(async () => {
  await resetDatabaseForTest()
})

describe('TrainingSettingsScreen（メロディ）', () => {
  test('初期値は 3 音・3 度まで・ふつう・最初の音を表示する', async () => {
    renderSettings('melody')
    expect(await pressedLabel('音の数')).toBe('3 音')
    expect(await pressedLabel('跳躍の上限')).toBe('3 度まで')
    expect(await pressedLabel('速さ')).toBe('ふつう')
    expect(await pressedLabel('最初の音を表示')).toBe('する')
  })

  test('選択肢は SPEC_02 のとおり', async () => {
    renderSettings('melody')
    expect(await optionLabels('音の数', 'button')).toEqual([
      '3 音',
      '4 音',
      '5 音',
      '6 音',
      '7 音',
      '8 音',
    ])
    expect(await optionLabels('跳躍の上限', 'button')).toEqual([
      '3 度まで',
      '5 度まで',
      'オクターブまで',
    ])
    expect(await optionLabels('速さ', 'button')).toEqual(['ゆっくり', 'ふつう', 'はやい'])
    expect(await optionLabels('最初の音を表示', 'button')).toEqual(['する', 'しない'])
  })

  test('変更は即時に保存され，開き直しても残る', async () => {
    const first = renderSettings('melody')
    await clickOption(first.user, '音の数', 'button', '8 音')
    await clickOption(first.user, '速さ', 'button', 'はやい')
    await clickOption(first.user, '最初の音を表示', 'button', 'しない')

    reopen(first.unmount, 'melody')
    expect(await pressedLabel('音の数')).toBe('8 音')
    expect(await pressedLabel('速さ')).toBe('はやい')
    expect(await pressedLabel('最初の音を表示')).toBe('しない')
  })

  test('音階・調・音域の初期値は長音階・C のみ・1 オクターブ', async () => {
    renderSettings('melody')
    expect(await pressedLabel('音階')).toBe('長音階')
    expect(await pressedLabel('調')).toBe('C のみ')
    expect(await pressedLabel('音域')).toBe('1 オクターブ')
  })

  test('音階・調・音域の選択肢は SPEC_02 のとおり', async () => {
    renderSettings('melody')
    expect(await optionLabels('音階', 'button')).toEqual(['長音階', '短音階', '半音階'])
    expect(await optionLabels('調', 'button')).toEqual(['C のみ', 'ランダム'])
    expect(await optionLabels('音域', 'button')).toEqual(['1 オクターブ', '2 オクターブ'])
  })

  test('音階・調・音域の変更は即時に保存され，開き直しても残る', async () => {
    const first = renderSettings('melody')
    await clickOption(first.user, '音階', 'button', '短音階')
    await clickOption(first.user, '調', 'button', 'ランダム')
    await clickOption(first.user, '音域', 'button', '2 オクターブ')

    reopen(first.unmount, 'melody')
    expect(await pressedLabel('音階')).toBe('短音階')
    expect(await pressedLabel('調')).toBe('ランダム')
    expect(await pressedLabel('音域')).toBe('2 オクターブ')
  })

  test('音階・調・音域が保存されていない古い設定を開くと，その 3 項目は初期値で表示する', async () => {
    await saveSetting(trainingSettingKey('melody'), {
      length: 5,
      leapLimit: 'fifth',
      tempo: 'slow',
      isFirstNoteShown: false,
    })
    renderSettings('melody')
    expect(await pressedLabel('音の数')).toBe('5 音')
    expect(await pressedLabel('音階')).toBe('長音階')
    expect(await pressedLabel('調')).toBe('C のみ')
    expect(await pressedLabel('音域')).toBe('1 オクターブ')
  })

  test('「初期設定に戻す」で音の数・音階・音域が初期値に戻る', async () => {
    const { user } = renderSettings('melody')
    await clickOption(user, '音の数', 'button', '5 音')
    await clickOption(user, '音階', 'button', '半音階')
    await clickOption(user, '音域', 'button', '2 オクターブ')
    await user.click(screen.getByRole('button', { name: '初期設定に戻す' }))
    expect(await pressedLabel('音の数')).toBe('3 音')
    expect(await pressedLabel('音階')).toBe('長音階')
    expect(await pressedLabel('音域')).toBe('1 オクターブ')
  })
})
