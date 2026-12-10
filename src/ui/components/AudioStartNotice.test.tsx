import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test, vi } from 'vitest'

import { AudioStartNotice } from './AudioStartNotice.tsx'

// jsdom には Web Audio API が無いため，音声の開始（resume）だけを持つ代わりのものに差し替える．
// 音層は AudioContext を 1 つだけ作って使い回すため，開始できるかはテストごとにこの変数で切り替える
let canStart = true

class FakeAudioContext {
  state: 'suspended' | 'running' = 'suspended'
  readonly destination = {}
  createDynamicsCompressor() {
    return { connect: () => undefined }
  }
  createGain() {
    return { connect: () => undefined }
  }
  resume(): Promise<void> {
    if (!canStart) return Promise.reject(new Error('開始できません'))
    this.state = 'running'
    return Promise.resolve()
  }
}

beforeAll(() => {
  vi.stubGlobal('AudioContext', FakeAudioContext)
  // 消音スイッチへの対処は Audio Session API がある場合の経路を通す（jsdom の audio 要素は再生できないため）
  Object.defineProperty(navigator, 'audioSession', {
    value: { type: 'auto' },
    configurable: true,
  })
})

afterAll(() => {
  vi.unstubAllGlobals()
  Reflect.deleteProperty(navigator, 'audioSession')
})

beforeEach(() => {
  canStart = true
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
})

// console.error の呼び出しの履歴を次のテストに持ち越さない（開始の失敗を console.error の呼び出しで待ち合わせるため）
afterEach(() => {
  vi.restoreAllMocks()
})

describe('AudioStartNotice', () => {
  test('音を再生できなかったことと「タップして音を有効にする」ボタンを出す', () => {
    render(<AudioStartNotice onStarted={() => undefined} />)
    expect(screen.getByRole('alert')).toHaveTextContent('音を再生できませんでした')
    expect(screen.getByRole('button', { name: 'タップして音を有効にする' })).toBeInTheDocument()
  })

  // 音層は一度開始すると開始済みのままになるため，開始できない場合を先に確かめる
  test('開始できなかったときは表示を残し，もう一度タップできる', async () => {
    canStart = false
    const user = userEvent.setup()
    const onStarted = vi.fn()
    render(<AudioStartNotice onStarted={onStarted} />)
    await user.click(screen.getByRole('button', { name: 'タップして音を有効にする' }))
    await vi.waitFor(() => expect(console.error).toHaveBeenCalled())
    expect(onStarted).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'タップして音を有効にする' })).toBeEnabled()
  })

  test('タップして音声を開始できたら，開始できたことを知らせる', async () => {
    canStart = true
    const user = userEvent.setup()
    const onStarted = vi.fn()
    render(<AudioStartNotice onStarted={onStarted} />)
    await user.click(screen.getByRole('button', { name: 'タップして音を有効にする' }))
    await vi.waitFor(() => expect(onStarted).toHaveBeenCalled())
  })
})
