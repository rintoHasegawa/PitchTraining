import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, test, vi } from 'vitest'

import type { NoteNotation } from '../../../quiz/music/note.ts'
import type { Training } from '../../../quiz/record.ts'
import { resetDatabaseForTest } from '../../../storage/database.ts'
import { saveSetting, trainingSettingKey } from '../../../storage/settings.ts'
import { TrainingSettingsScreen } from './TrainingSettingsScreen.tsx'

function renderSettings(training: Training, notation: NoteNotation = 'solfege') {
  const onBack = vi.fn()
  const view = render(
    <TrainingSettingsScreen training={training} notation={notation} onBack={onBack} />,
  )
  return { onBack, user: userEvent.setup(), unmount: view.unmount }
}

/** 画面を閉じて開き直す（保存した設定が読み込まれるか確かめる） */
function reopen(
  unmount: () => void,
  training: Training,
  notation: NoteNotation = 'solfege',
): ReturnType<typeof renderSettings> {
  unmount()
  return renderSettings(training, notation)
}

async function group(name: string): Promise<HTMLElement> {
  return screen.findByRole('group', { name })
}

async function checkedLabels(groupName: string): Promise<string[]> {
  const field = await group(groupName)
  return within(field)
    .getAllByRole('checkbox')
    .filter((checkbox) => (checkbox as HTMLInputElement).checked)
    .map((checkbox) => checkbox.closest('label')?.textContent ?? '')
}

async function optionLabels(groupName: string, role: 'checkbox' | 'button'): Promise<string[]> {
  const field = await group(groupName)
  return within(field)
    .getAllByRole(role)
    .map((element) =>
      role === 'checkbox' ? (element.closest('label')?.textContent ?? '') : element.textContent,
    )
    .map((label) => label ?? '')
}

async function pressedLabel(groupName: string): Promise<string> {
  const field = await group(groupName)
  const pressed = within(field).getAllByRole('button', { pressed: true })
  expect(pressed).toHaveLength(1)
  return pressed[0].textContent ?? ''
}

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

  describe('音程', () => {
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
      await first.user.click(
        within(await group('出題する音程')).getByRole('checkbox', { name: '短 6 度' }),
      )
      await first.user.click(
        within(await group('鳴らし方')).getByRole('checkbox', { name: '下行' }),
      )
      await first.user.click(
        within(await group('音域')).getByRole('button', { name: '広い（C2〜C6）' }),
      )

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
      await first.user.click(
        within(await group('出題する音程')).getByRole('checkbox', { name: '短 6 度' }),
      )
      await first.user.click(
        within(await group('音域')).getByRole('button', { name: '狭い（C4〜C5）' }),
      )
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

  describe('単音', () => {
    test('初期値は白鍵の 7 音・基準音あり・狭い', async () => {
      renderSettings('note')
      expect(await checkedLabels('出題する音')).toEqual([
        'ド',
        'レ',
        'ミ',
        'ファ',
        'ソ',
        'ラ',
        'シ',
      ])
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
      await first.user.click(
        within(await group('出題する音')).getByRole('checkbox', { name: 'ド#' }),
      )
      await first.user.click(within(await group('基準音')).getByRole('button', { name: 'なし' }))

      reopen(first.unmount, 'note')
      expect(await checkedLabels('出題する音')).toContain('ド#')
      expect(await pressedLabel('基準音')).toBe('なし')
    })
  })

  describe('和音', () => {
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
      await first.user.click(
        within(await group('鳴らし方')).getByRole('checkbox', { name: '分散' }),
      )
      await first.user.click(
        within(await group('転回形')).getByRole('button', { name: '転回形を含む' }),
      )

      await first.user.click(
        within(await group('構成音の表示（回答後）')).getByRole('button', { name: '表示しない' }),
      )

      reopen(first.unmount, 'chord')
      expect(await checkedLabels('鳴らし方')).toEqual(['同時', '分散'])
      expect(await pressedLabel('転回形')).toBe('転回形を含む')
      expect(await pressedLabel('構成音の表示（回答後）')).toBe('表示しない')
    })
  })

  describe('メロディ', () => {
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
      await first.user.click(within(await group('音の数')).getByRole('button', { name: '8 音' }))
      await first.user.click(within(await group('速さ')).getByRole('button', { name: 'はやい' }))
      await first.user.click(
        within(await group('最初の音を表示')).getByRole('button', { name: 'しない' }),
      )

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
      await first.user.click(within(await group('音階')).getByRole('button', { name: '短音階' }))
      await first.user.click(within(await group('調')).getByRole('button', { name: 'ランダム' }))
      await first.user.click(
        within(await group('音域')).getByRole('button', { name: '2 オクターブ' }),
      )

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

    test('「初期設定に戻す」で音階・調・音域も初期値に戻る', async () => {
      const { user } = renderSettings('melody')
      await user.click(within(await group('音階')).getByRole('button', { name: '半音階' }))
      await user.click(within(await group('音域')).getByRole('button', { name: '2 オクターブ' }))
      await user.click(screen.getByRole('button', { name: '初期設定に戻す' }))
      expect(await pressedLabel('音階')).toBe('長音階')
      expect(await pressedLabel('音域')).toBe('1 オクターブ')
    })

    test('「初期設定に戻す」で初期値に戻る', async () => {
      const { user } = renderSettings('melody')
      await user.click(within(await group('音の数')).getByRole('button', { name: '5 音' }))
      await user.click(screen.getByRole('button', { name: '初期設定に戻す' }))
      expect(await pressedLabel('音の数')).toBe('3 音')
    })
  })

  test('練習の種類ごとに別々に保存する', async () => {
    const first = renderSettings('interval')
    await first.user.click(
      within(await group('音域')).getByRole('button', { name: '広い（C2〜C6）' }),
    )
    first.unmount()

    renderSettings('note')
    expect(await pressedLabel('音域')).toBe('狭い（C4〜B4）')
  })
})
