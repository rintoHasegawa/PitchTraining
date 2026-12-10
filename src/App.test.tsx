import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, test, vi } from 'vitest'

import { App } from './App.tsx'
import { createSeededRandom } from './quiz/music/random.ts'
import { loadAnswers } from './storage/answers.ts'
import { resetDatabaseForTest } from './storage/database.ts'
import {
  failSampleLoading,
  finishAudioStart,
  finishSampleLoading,
  holdAudioStart,
  lastPlayedNotes,
  playedNotes,
  resetAudioMock,
  setSampleLoadMode,
} from './test/homePracticeAudioMock.ts'
import { playedNoteName, wrongNameFor } from './test/solfegeName.ts'

// jsdom には Web Audio API が無いため，音層だけを差し替える（鳴らした音を記録する）
vi.mock('./audio/player.ts', () => import('./test/homePracticeAudioMock.ts'))

/** 単音の問題の音名（基準音の後に鳴った，最後の音） */
function noteQuestionName(): string {
  return playedNoteName(lastPlayedNotes())
}

/** ホームから単音の練習を始め，練習画面が出て 1 問目の音が鳴るまで待つ */
async function startNotePractice(user: ReturnType<typeof userEvent.setup>) {
  await user.click(await screen.findByRole('button', { name: '単音' }))
  await screen.findByRole('heading', { name: '単音' })
  // 1 問目の音は描画の後の useEffect で鳴る．見出しが出た時点ではまだ鳴っていないことがあり，
  // テストを並列に実行して遅くなったときに失敗していたため，鳴るまで待つ
  await waitFor(() => expect(playedNotes().length).toBeGreaterThan(0))
}

beforeEach(async () => {
  await resetDatabaseForTest()
  resetAudioMock()
  // 出題の乱数を固定する
  vi.spyOn(Math, 'random').mockImplementation(createSeededRandom(3))
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

test('アプリ名が表示される', () => {
  render(<App />)
  expect(screen.getByRole('heading', { name: 'PitchTraining' })).toBeInTheDocument()
})

describe('起動と音源の読み込み', () => {
  test('音源の読み込み中は練習のカードが「準備中」で，読み込みが終わると押せる', async () => {
    setSampleLoadMode('pending')
    render(<App />)
    expect(screen.getByRole('button', { name: '単音 準備中' })).toBeDisabled()
    finishSampleLoading()
    expect(await screen.findByRole('button', { name: '単音' })).toBeEnabled()
  })

  test('音源の読み込みに失敗したら「再読み込み」で読み込み直せる', async () => {
    setSampleLoadMode('pending')
    const user = userEvent.setup()
    render(<App />)
    failSampleLoading()
    expect(await screen.findByText('音の読み込みに失敗しました')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '単音 準備中' })).toBeDisabled()

    setSampleLoadMode('succeed')
    await user.click(screen.getByRole('button', { name: '再読み込み' }))
    expect(await screen.findByRole('button', { name: '単音' })).toBeEnabled()
    expect(screen.queryByText('音の読み込みに失敗しました')).not.toBeInTheDocument()
  })
})

describe('画面遷移', () => {
  test('ホームでカードを選ぶと練習画面になり，1 問目の音が鳴る', async () => {
    const user = userEvent.setup()
    render(<App />)
    await startNotePractice(user)
    expect(playedNotes()).toHaveLength(1)
    expect(screen.getByRole('button', { name: 'もう一度聴く' })).toBeInTheDocument()
  })

  test('1 問回答して終了すると結果画面を表示し，「ホームへ」でホームに戻る', async () => {
    const user = userEvent.setup()
    render(<App />)
    await startNotePractice(user)
    await user.click(screen.getByRole('button', { name: noteQuestionName() }))
    await user.click(screen.getByRole('button', { name: '終了' }))

    expect(await screen.findByRole('heading', { name: '単音の結果' })).toBeInTheDocument()
    expect(screen.getByText('回答数').nextElementSibling).toHaveTextContent('1 問')
    expect(screen.getByText('正答数').nextElementSibling).toHaveTextContent('1 問')
    expect(screen.getByText('正答率').nextElementSibling).toHaveTextContent('100%')

    await user.click(screen.getByRole('button', { name: 'ホームへ' }))
    expect(await screen.findByRole('heading', { name: 'PitchTraining' })).toBeInTheDocument()
  })

  test('間違えた問題は結果画面に「正解 → 回答」の形で出る', async () => {
    const user = userEvent.setup()
    render(<App />)
    await startNotePractice(user)
    const correctName = noteQuestionName()
    const wrongName = wrongNameFor(correctName)
    await user.click(screen.getByRole('button', { name: wrongName }))
    await user.click(screen.getByRole('button', { name: '終了' }))

    await screen.findByRole('heading', { name: '単音の結果' })
    expect(screen.getByText(`${correctName} → ${wrongName}と回答`)).toBeInTheDocument()
  })

  test('1 問も回答せずに終了すると，結果画面を経由せずホームに戻る', async () => {
    const user = userEvent.setup()
    render(<App />)
    await startNotePractice(user)
    await user.click(screen.getByRole('button', { name: '終了' }))
    expect(await screen.findByRole('heading', { name: 'PitchTraining' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: '単音の結果' })).not.toBeInTheDocument()
  })

  test('結果画面の「もう一度」で同じ練習を最初から始める', async () => {
    const user = userEvent.setup()
    render(<App />)
    await startNotePractice(user)
    await user.click(screen.getByRole('button', { name: noteQuestionName() }))
    await user.click(screen.getByRole('button', { name: '終了' }))
    await user.click(await screen.findByRole('button', { name: 'もう一度' }))

    expect(await screen.findByRole('heading', { name: '単音' })).toBeInTheDocument()
    expect(screen.getByText('正解 0 / 0')).toBeInTheDocument()
  })

  test('メロディの練習も，1 問回答して終了すると結果画面を経由する', async () => {
    const user = userEvent.setup()
    render(<App />)
    await user.click(await screen.findByRole('button', { name: 'メロディ' }))
    await screen.findByRole('heading', { name: 'メロディ' })
    // 初期設定は 3 音・最初の音を表示するので，残り 2 音を入力すると回答が確定する
    await user.click(screen.getByRole('button', { name: 'ド' }))
    await user.click(screen.getByRole('button', { name: 'ド' }))
    await user.click(screen.getByRole('button', { name: '終了' }))
    expect(await screen.findByRole('heading', { name: 'メロディの結果' })).toBeInTheDocument()
  })

  test('歯車ボタンで練習の設定画面を開き，「戻る」でホームに戻る', async () => {
    const user = userEvent.setup()
    render(<App />)
    await user.click(screen.getByRole('button', { name: '音程の設定' }))
    expect(await screen.findByRole('heading', { name: '音程の設定' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: '戻る' }))
    expect(await screen.findByRole('heading', { name: 'PitchTraining' })).toBeInTheDocument()
  })

  test('「成績」で成績画面を開き，「戻る」でホームに戻る', async () => {
    const user = userEvent.setup()
    render(<App />)
    await user.click(screen.getByRole('button', { name: '成績' }))
    expect(await screen.findByRole('heading', { name: '成績' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: '戻る' }))
    expect(await screen.findByRole('heading', { name: 'PitchTraining' })).toBeInTheDocument()
  })

  test('「設定」でアプリの設定画面を開き，「戻る」でホームに戻る', async () => {
    const user = userEvent.setup()
    render(<App />)
    await user.click(screen.getByRole('button', { name: '設定' }))
    expect(await screen.findByRole('heading', { name: 'アプリの設定' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: '戻る' }))
    expect(await screen.findByRole('heading', { name: 'PitchTraining' })).toBeInTheDocument()
  })

  test('カードをタップして音声の開始を待つ間に「成績」を開いたら，開始が終わっても成績画面に留まる', async () => {
    holdAudioStart()
    const user = userEvent.setup()
    render(<App />)
    await user.click(await screen.findByRole('button', { name: '単音' }))
    await user.click(screen.getByRole('button', { name: '成績' }))
    await screen.findByRole('heading', { name: '成績' })

    finishAudioStart()
    // 練習画面に切り替わらないことを確かめるため，切り替わるのに十分な時間だけ待つ
    await expect(screen.findByRole('heading', { name: '単音' }, { timeout: 500 })).rejects.toThrow()
    expect(screen.getByRole('heading', { name: '成績' })).toBeInTheDocument()
  })
})

describe('回答の記録', () => {
  test('回答すると IndexedDB に正誤が記録される', async () => {
    const user = userEvent.setup()
    render(<App />)
    await startNotePractice(user)
    const correctName = noteQuestionName()
    await user.click(screen.getByRole('button', { name: wrongNameFor(correctName) }))

    await waitFor(async () => expect(await loadAnswers()).toHaveLength(1))
    const [record] = await loadAnswers()
    expect(record.training).toBe('note')
    expect(record.correct).toBe(false)
  })

  test('回答せずに終了した問題は記録しない', async () => {
    const user = userEvent.setup()
    render(<App />)
    await startNotePractice(user)
    await user.click(screen.getByRole('button', { name: noteQuestionName() }))
    await user.click(screen.getByRole('button', { name: '次へ' }))
    // 2 問目は回答せずに終了する
    await user.click(screen.getByRole('button', { name: '終了' }))
    await screen.findByRole('heading', { name: '単音の結果' })

    await waitFor(async () => expect(await loadAnswers()).toHaveLength(1))
    expect(screen.getByText('回答数').nextElementSibling).toHaveTextContent('1 問')
  })

  test('1 回の練習の回答は同じ練習の回として記録される', async () => {
    const user = userEvent.setup()
    render(<App />)
    await startNotePractice(user)
    await user.click(screen.getByRole('button', { name: noteQuestionName() }))
    await user.click(screen.getByRole('button', { name: '次へ' }))
    await user.click(screen.getByRole('button', { name: noteQuestionName() }))

    await waitFor(async () => expect(await loadAnswers()).toHaveLength(2))
    const records = await loadAnswers()
    expect(records[0].sessionId).toBe(records[1].sessionId)
  })

  test('練習を終えてホームに戻ると，今日の回答数に反映される', async () => {
    const user = userEvent.setup()
    render(<App />)
    await startNotePractice(user)
    await user.click(screen.getByRole('button', { name: noteQuestionName() }))
    await user.click(screen.getByRole('button', { name: '終了' }))
    await user.click(await screen.findByRole('button', { name: 'ホームへ' }))

    await waitFor(() =>
      expect(screen.getByText(/今日の回答数/)).toHaveTextContent('今日の回答数 1 問'),
    )
  })
})
