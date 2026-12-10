// 音層の「中断からの復帰」の確認．jsdom には Web Audio API が無いため，必要な分だけの偽物を使う

import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'

type FakeNode = {
  connect: () => void
  disconnect: () => void
}

class FakeAudioContext extends EventTarget {
  static created: FakeAudioContext[] = []
  static startedCount = 0
  // false にすると resume が終わらない（iOS でタップの外から再開しようとしたときの動き）
  static canResume = true
  state = 'suspended'
  currentTime = 0
  readonly destination = {}
  isClosed = false

  constructor() {
    super()
    FakeAudioContext.created.push(this)
  }

  resume(): Promise<void> {
    if (!FakeAudioContext.canResume) return new Promise(() => {})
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
      start: () => {
        FakeAudioContext.startedCount++
      },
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

/** 再開を待つ Promise の後続の処理まで進める */
function flushPromises(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0))
}

const NOTE = { midi: 60, startSec: 0, durationSec: 1 }

beforeEach(() => {
  FakeAudioContext.created = []
  FakeAudioContext.startedCount = 0
  FakeAudioContext.canResume = true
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
  vi.useRealTimers()
  vi.restoreAllMocks()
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
  })

  test('復帰後に音を鳴らすと，案内を出さずに音声を作り直して鳴らす', async () => {
    const player = await loadPlayer()
    await player.loadSamples()
    await player.startAudio()
    const [oldContext] = FakeAudioContext.created

    setVisibility('hidden')
    setVisibility('visible')
    player.playNotes([NOTE])
    await flushPromises()

    expect(FakeAudioContext.created).toHaveLength(2)
    expect(oldContext.isClosed).toBe(true)
    expect(FakeAudioContext.startedCount).toBe(1)
    expect(player.isAudioRunning()).toBe(true)
  })

  test('タップの外で再開できなかったときは，例外を投げずに鳴らさない', async () => {
    vi.useFakeTimers()
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const player = await loadPlayer()
    await player.loadSamples()
    await player.startAudio()
    setVisibility('hidden')
    setVisibility('visible')
    FakeAudioContext.canResume = false

    expect(() => player.playNotes([NOTE])).not.toThrow()
    await vi.advanceTimersByTimeAsync(5000)

    expect(FakeAudioContext.startedCount).toBe(0)
    expect(console.error).toHaveBeenCalledWith('音声を再開できませんでした', expect.any(Error))
  })

  test('再開を待つ間に止めた音は，再開した後も鳴らさない', async () => {
    const player = await loadPlayer()
    await player.loadSamples()
    await player.startAudio()
    setVisibility('hidden')
    setVisibility('visible')

    player.playNotes([NOTE])
    player.stopAllNotes()
    await flushPromises()

    expect(FakeAudioContext.startedCount).toBe(0)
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
