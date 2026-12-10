import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'

import type { AnswerRecord, Training } from '../../../quiz/record.ts'
import { TRAININGS } from '../../../quiz/record.ts'
import { addAnswer } from '../../../storage/answers.ts'
import { resetDatabaseForTest } from '../../../storage/database.ts'
import { saveSetting, trainingSettingKey } from '../../../storage/settings.ts'
import { resetAudioMock, setAudioCanStart } from '../../../test/homePracticeAudioMock.ts'
import type { SampleLoadStatus } from '../../hooks/useSampleLoader.ts'
import { HomeScreen } from './HomeScreen.tsx'

// jsdom には Web Audio API が無いため，音層だけを差し替える
vi.mock('../../../audio/player.ts', () => import('../../../test/homePracticeAudioMock.ts'))

const DAY_MS = 24 * 60 * 60 * 1000

// 現在時刻を固定する（実時間のままだと，0 時をまたいで実行したときに「今日」の件数が変わり得る）
// 2026 年 12 月 10 日 8:30（端末の現地時刻．どのタイムゾーンで実行しても同じ意味になる）
const NOW = new Date(2026, 11, 10, 8, 30).getTime()

type RenderOptions = {
  readonly sampleStatus?: SampleLoadStatus
  readonly availableTrainings?: readonly Training[]
}

function renderHome({
  sampleStatus = 'ready',
  availableTrainings = TRAININGS,
}: RenderOptions = {}) {
  const handlers = {
    onRetryLoad: vi.fn(),
    onStartPractice: vi.fn(),
    onOpenTrainingSettings: vi.fn(),
    onOpenRecords: vi.fn(),
    onOpenAppSettings: vi.fn(),
  }
  render(
    <HomeScreen
      sampleStatus={sampleStatus}
      availableTrainings={availableTrainings}
      {...handlers}
    />,
  )
  return handlers
}

function answer(overrides: Partial<AnswerRecord>): AnswerRecord {
  return {
    answeredAt: NOW,
    sessionId: 'session-1',
    training: 'interval',
    questionKey: 'P5',
    answerKey: 'P5',
    correct: true,
    detail: {},
    ...overrides,
  }
}

/** 練習名のボタンを含むカード（li） */
function cardOf(name: string): HTMLElement {
  const card = screen.getByRole('button', { name: new RegExp(`^${name}( 準備中)?$`) }).closest('li')
  if (card === null) throw new Error(`カードが見つかりません: ${name}`)
  return card
}

beforeEach(async () => {
  await resetDatabaseForTest()
  resetAudioMock()
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(NOW)
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('HomeScreen', () => {
  test('4 種類の練習を音程・単音・和音・メロディの順にカードで並べる', () => {
    renderHome()
    const cards = screen.getAllByRole('listitem')
    expect(cards).toHaveLength(4)
    const names = cards.map(
      (card) => within(card).getAllByRole('button')[0].textContent?.trim() ?? '',
    )
    expect(names).toEqual(['音程', '単音', '和音', 'メロディ'])
  })

  test('記録が無いときは今日の回答数が 0 問になる', async () => {
    renderHome()
    expect(await screen.findByText('0 問')).toBeInTheDocument()
  })

  test('今日の回答数は今日の回答だけを数える', async () => {
    await addAnswer(answer({ answeredAt: NOW }))
    await addAnswer(answer({ answeredAt: NOW, training: 'note', questionKey: 'C', answerKey: 'D' }))
    // 2 日前の回答は今日に含めない
    await addAnswer(answer({ answeredAt: NOW - 2 * DAY_MS }))
    renderHome()
    await waitFor(() =>
      expect(screen.getByText(/今日の回答数/)).toHaveTextContent('今日の回答数 2 問'),
    )
  })

  test('今日の回答数は 0 時ちょうどの回答を数え，前日 23:59 の回答を数えない', async () => {
    await addAnswer(answer({ answeredAt: new Date(2026, 11, 10, 0, 0).getTime() }))
    await addAnswer(answer({ answeredAt: new Date(2026, 11, 9, 23, 59).getTime() }))
    renderHome()
    await waitFor(() =>
      expect(screen.getByText(/今日の回答数/)).toHaveTextContent('今日の回答数 1 問'),
    )
  })

  test('各カードに初期設定の出題範囲の要約を表示する', async () => {
    renderHome()
    expect(await within(cardOf('音程')).findByText('5 種類・上行')).toBeInTheDocument()
    expect(within(cardOf('単音')).getByText('7 音・基準音あり')).toBeInTheDocument()
    expect(within(cardOf('和音')).getByText('4 種類・同時')).toBeInTheDocument()
    expect(within(cardOf('メロディ')).getByText('3 音・3 度まで')).toBeInTheDocument()
  })

  test('保存した設定が要約に反映される', async () => {
    await saveSetting(trainingSettingKey('interval'), {
      intervals: ['M2', 'P5'],
      directions: ['ascending', 'descending'],
      range: 'normal',
    })
    renderHome()
    expect(await within(cardOf('音程')).findByText('2 種類・上行・下行')).toBeInTheDocument()
  })

  test('直近 7 日間の正答率を練習ごとに表示する', async () => {
    await addAnswer(answer({ answeredAt: NOW, correct: true }))
    await addAnswer(answer({ answeredAt: NOW - 3 * DAY_MS, correct: false }))
    await addAnswer(answer({ answeredAt: NOW, training: 'note', correct: true }))
    renderHome()
    expect(await within(cardOf('音程')).findByText('直近 7 日 50%')).toBeInTheDocument()
    expect(within(cardOf('単音')).getByText('直近 7 日 100%')).toBeInTheDocument()
  })

  test('直近 7 日間に回答が無い練習は正答率を「—」で表示する', async () => {
    // 8 日以上前の回答は直近 7 日に含めない
    await addAnswer(answer({ answeredAt: NOW - 8 * DAY_MS, training: 'chord' }))
    renderHome()
    await screen.findByText('0 問')
    expect(within(cardOf('和音')).getByText('直近 7 日 —')).toBeInTheDocument()
  })

  test('音源の読み込み中は練習のカードが「準備中」で押せない', () => {
    renderHome({ sampleStatus: 'loading' })
    for (const name of ['音程', '単音', '和音', 'メロディ']) {
      const button = screen.getByRole('button', { name: `${name} 準備中` })
      expect(button).toBeDisabled()
    }
  })

  test('音源の読み込みが終わると練習のカードを押せる', () => {
    renderHome({ sampleStatus: 'ready' })
    expect(screen.getByRole('button', { name: '音程' })).toBeEnabled()
    expect(screen.queryByText('準備中')).not.toBeInTheDocument()
  })

  test('練習画面が無い練習は読み込み後も「準備中」で押せない', () => {
    renderHome({ sampleStatus: 'ready', availableTrainings: ['interval'] })
    expect(screen.getByRole('button', { name: '音程' })).toBeEnabled()
    expect(screen.getByRole('button', { name: '単音 準備中' })).toBeDisabled()
  })

  test('音源の読み込みに失敗するとメッセージと「再読み込み」を出し，カードは押せない', () => {
    renderHome({ sampleStatus: 'failed' })
    expect(screen.getByText('音の読み込みに失敗しました')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '音程 準備中' })).toBeDisabled()
  })

  test('「再読み込み」で読み込み直しを求める', async () => {
    const user = userEvent.setup()
    const handlers = renderHome({ sampleStatus: 'failed' })
    await user.click(screen.getByRole('button', { name: '再読み込み' }))
    expect(handlers.onRetryLoad).toHaveBeenCalled()
  })

  test('読み込みに成功しているときは失敗のメッセージを出さない', () => {
    renderHome({ sampleStatus: 'ready' })
    expect(screen.queryByText('音の読み込みに失敗しました')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: '再読み込み' })).not.toBeInTheDocument()
  })

  test('カードをタップすると，音声を開始してその練習を始める', async () => {
    const user = userEvent.setup()
    const handlers = renderHome()
    await user.click(screen.getByRole('button', { name: '和音' }))
    expect(handlers.onStartPractice).toHaveBeenCalledWith('chord')
  })

  test('音声を開始できないときは「タップして音を有効にする」を出し，練習を始めない', async () => {
    setAudioCanStart(false)
    const user = userEvent.setup()
    const handlers = renderHome()
    await user.click(screen.getByRole('button', { name: '単音' }))
    expect(
      await screen.findByRole('button', { name: 'タップして音を有効にする' }),
    ).toBeInTheDocument()
    expect(handlers.onStartPractice).not.toHaveBeenCalled()
  })

  test('「タップして音を有効にする」で音声を開始できたら，選んだ練習を始める', async () => {
    setAudioCanStart(false)
    const user = userEvent.setup()
    const handlers = renderHome()
    await user.click(screen.getByRole('button', { name: '単音' }))
    const enableButton = await screen.findByRole('button', { name: 'タップして音を有効にする' })
    setAudioCanStart(true)
    await user.click(enableButton)
    expect(handlers.onStartPractice).toHaveBeenCalledWith('note')
  })

  test('歯車ボタンでその練習の設定を開く', async () => {
    const user = userEvent.setup()
    const handlers = renderHome()
    await user.click(screen.getByRole('button', { name: 'メロディの設定' }))
    expect(handlers.onOpenTrainingSettings).toHaveBeenCalledWith('melody')
  })

  test('歯車ボタンは音源の読み込み中でも押せる', () => {
    renderHome({ sampleStatus: 'loading' })
    expect(screen.getByRole('button', { name: '音程の設定' })).toBeEnabled()
  })

  test('下部の「成績」で成績画面を開く', async () => {
    const user = userEvent.setup()
    const handlers = renderHome()
    await user.click(screen.getByRole('button', { name: '成績' }))
    expect(handlers.onOpenRecords).toHaveBeenCalled()
  })

  test('下部の「設定」でアプリの設定画面を開く', async () => {
    const user = userEvent.setup()
    const handlers = renderHome()
    await user.click(screen.getByRole('button', { name: '設定' }))
    expect(handlers.onOpenAppSettings).toHaveBeenCalled()
  })
})
