// 音層の「中断からの復帰」の確認．jsdom には Web Audio API が無いため，必要な分だけの偽物を使う

import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'

type FakeNode = {
  connect: () => void
  disconnect: () => void
}

class FakeAudioContext extends EventTarget {
  static created: FakeAudioContext[] = []
  state = 'suspended'
  currentTime = 0
  readonly destination = {}
  isClosed = false

  constructor() {
    super()
    FakeAudioContext.created.push(this)
  }

  resume(): Promise<void> {
    this.state = 'running'
    return Promise.resolve()
  }

  close(): Promise<void> {
    this.isClosed = true
    this.state = 'closed'
    return Promise.resolve()
  }

  decodeAudioData(): Promise<object> {
    return Promise.resolve({ duration: 3 })
  }

  createDynamicsCompressor(): FakeNode {
    return { connect: () => {}, disconnect: () => {} }
  }

  createGain() {
    const param = {
      setValueAtTime: () => {},
      exponentialRampToValueAtTime: () => {},
    }
    return { gain: param, connect: () => {}, disconnect: () => {} }
  }

  createBufferSource() {
    return {
      buffer: null,
      playbackRate: { value: 1 },
      connect: () => {},
      addEventListener: () => {},
      start: () => {},
      stop: () => {},
    }
  }
}

function setVisibility(state: 'hidden' | 'visible') {
  Object.defineProperty(document, 'visibilityState', { configurable: true, value: state })
  document.dispatchEvent(new Event('visibilitychange'))
}

// player.ts はモジュール内に状態を持つため，テストごとに読み込み直す
async function loadPlayer() {
  vi.resetModules()
  return import('./player.ts')
}

const NOTE = { midi: 60, startSec: 0, durationSec: 1 }

beforeEach(() => {
  FakeAudioContext.created = []
  vi.stubGlobal('AudioContext', FakeAudioContext)
  vi.stubGlobal(
    'fetch',
    vi.fn(() => Promise.resolve(new Response(new ArrayBuffer(8), { status: 200 }))),
  )
  // 消音スイッチへの対処は Audio Session API がある前提で済ませる（audio 要素は jsdom で再生できない）
  Object.defineProperty(navigator, 'audioSession', {
    configurable: true,
    value: { type: 'auto' },
  })
  setVisibility('visible')
})

afterEach(() => {
  vi.unstubAllGlobals()
  Reflect.deleteProperty(navigator, 'audioSession')
})

describe('中断からの復帰（画面のロック・アプリの切り替え）', () => {
  test('アプリが裏に回ると，音声は鳴らせない状態として扱う', async () => {
    const player = await loadPlayer()
    await player.loadSamples()
    await player.startAudio()
    expect(player.isAudioRunning()).toBe(true)

    setVisibility('hidden')
    setVisibility('visible')

    expect(player.isAudioRunning()).toBe(false)
    expect(() => player.playNotes([NOTE])).toThrow('音声が中断されました')
  })

  test('復帰後にタップで音声を開始すると，音声を作り直して鳴らせるようになる', async () => {
    const player = await loadPlayer()
    await player.loadSamples()
    await player.startAudio()
    const [oldContext] = FakeAudioContext.created

    setVisibility('hidden')
    setVisibility('visible')
    await player.startAudio()

    expect(FakeAudioContext.created).toHaveLength(2)
    expect(oldContext.isClosed).toBe(true)
    expect(player.isAudioRunning()).toBe(true)
    // 読み込み済みの音源を使い回すため，読み込み直さずに鳴らせる
    expect(() => player.playNotes([NOTE])).not.toThrow()
  })

  test('iOS の中断（interrupted）でも，鳴らせない状態として扱う', async () => {
    const player = await loadPlayer()
    await player.loadSamples()
    await player.startAudio()
    const [context] = FakeAudioContext.created

    context.state = 'interrupted'
    context.dispatchEvent(new Event('statechange'))

    expect(player.isAudioRunning()).toBe(false)
    await player.startAudio()
    expect(player.isAudioRunning()).toBe(true)
  })

  test('中断が無ければ，音声は作り直さない', async () => {
    const player = await loadPlayer()
    await player.loadSamples()
    await player.startAudio()
    await player.startAudio()
    expect(FakeAudioContext.created).toHaveLength(1)
  })
})
