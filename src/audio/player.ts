// 音源の読み込みと再生（SPEC_03「アプリの構成」の音層）．
// 「どの高さの音を，いつ，どの長さで鳴らすか」だけを受け取り，問題の種類は知らない

import type { ScheduledNote } from '../quiz/music/scheduledNote.ts'
import { AudioStartError, SampleLoadError } from './errors.ts'
import { enablePlaybackSession } from './iosAudioSession.ts'
import { planNotePlayback, SAMPLE_MIDIS, sampleUrl } from './samples.ts'

// 和音（最大 4 音）を重ねても音割れしにくい音量にする
const NOTE_GAIN = 0.5
// 減衰の終わりの音量（指数的に下げるため 0 にはできない）
const SILENT_GAIN = 0.001
// タップの外で resume を呼ぶと iOS では完了しないことがあるため，待つ時間に上限を設ける
const RESUME_TIMEOUT_MS = 2000

let audioContext: AudioContext | null = null
let masterGain: GainNode | null = null
let sampleBuffers: ReadonlyMap<number, AudioBuffer> | null = null
let loadingPromise: Promise<void> | null = null
const activeSources = new Set<AudioBufferSourceNode>()
// iOS では画面のロックやアプリの切り替えで音声が中断され，復帰後も state が 'running' のまま
// 音が出なくなることがある．中断の可能性があったら AudioContext を作り直す（音源の AudioBuffer は使い回せる）
let isContextStale = false
// 音声の再開を待ってから鳴らす要求の番号．新しく鳴らす・止めるたびに進め，古い要求の音を鳴らさない
let playRequestId = 0

function markContextStale(): void {
  isContextStale = true
}

if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') markContextStale()
  })
}

function getContext(): AudioContext {
  if (audioContext === null) {
    if (typeof AudioContext === 'undefined') {
      throw new AudioStartError('この端末では Web Audio API が使えません')
    }
    audioContext = new AudioContext()
    // iOS の Safari は中断されると独自の状態 'interrupted' になる
    const context = audioContext
    context.addEventListener('statechange', () => {
      // 作り直した後に古い AudioContext から届いたイベントでは，新しい AudioContext を捨てない
      if (context !== audioContext) return
      // 'interrupted' は型定義に無い iOS 独自の状態のため，文字列として比べる
      if ((context.state as string) === 'interrupted') markContextStale()
    })
    // 和音を重ねたときの音割れを防ぐため，すべての音をコンプレッサーに通して出力する
    const compressor = audioContext.createDynamicsCompressor()
    compressor.connect(audioContext.destination)
    masterGain = audioContext.createGain()
    masterGain.connect(compressor)
  }
  return audioContext
}

// 判定を関数に分けるのは，state の比較が TypeScript の絞り込みで「常に偽」と扱われないようにするため
function isRunning(context: AudioContext): boolean {
  return context.state === 'running'
}

async function loadSample(context: AudioContext, sampleMidi: number): Promise<AudioBuffer> {
  const url = sampleUrl(sampleMidi, import.meta.env.BASE_URL)
  const response = await fetch(url)
  if (!response.ok) {
    throw new Error(`音源を取得できません: ${url}（${response.status}）`)
  }
  return context.decodeAudioData(await response.arrayBuffer())
}

async function loadAllSamples(): Promise<void> {
  const context = getContext()
  try {
    const buffers = await Promise.all(
      SAMPLE_MIDIS.map(
        async (sampleMidi) => [sampleMidi, await loadSample(context, sampleMidi)] as const,
      ),
    )
    sampleBuffers = new Map(buffers)
  } catch (error) {
    throw new SampleLoadError('音源の読み込みに失敗しました', { cause: error })
  }
}

/**
 * すべての音源を読み込む（SPEC_03「音源」: 読み込みが終わってから練習を開始できるようにする）．
 * 何度呼んでも読み込みは 1 回だけ．失敗したときは SampleLoadError を投げ，次の呼び出しで読み込み直す
 */
export function loadSamples(): Promise<void> {
  if (loadingPromise === null) {
    loadingPromise = loadAllSamples().catch((error: unknown) => {
      loadingPromise = null
      throw error
    })
  }
  return loadingPromise
}

export function areSamplesLoaded(): boolean {
  return sampleBuffers !== null
}

/** 音声が鳴らせる状態か */
export function isAudioRunning(): boolean {
  return audioContext !== null && !isContextStale && isRunning(audioContext)
}

/** 中断された可能性のある AudioContext を捨てる．次の getContext で作り直される */
function discardStaleContext(): void {
  if (!isContextStale || audioContext === null) {
    isContextStale = false
    return
  }
  stopAllNotes()
  const oldContext = audioContext
  audioContext = null
  masterGain = null
  isContextStale = false
  oldContext.close().catch((error: unknown) => {
    // 古い AudioContext を閉じられなくても，新しい AudioContext で鳴らせるため続ける
    console.error('中断された音声を閉じられませんでした', error)
  })
}

function withTimeout(promise: Promise<void>, timeoutMs: number): Promise<void> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(
      () => reject(new Error('音声の開始が時間内に終わりませんでした')),
      timeoutMs,
    )
    promise.then(
      () => {
        clearTimeout(timer)
        resolve()
      },
      (error: unknown) => {
        clearTimeout(timer)
        reject(error)
      },
    )
  })
}

/**
 * 音声を開始する．iOS はタップの処理の中でないと音声を開始できないため，
 * タップのイベントハンドラから（他の await より前に）呼ぶ．開始できなければ AudioStartError を投げる
 */
export async function startAudio(): Promise<void> {
  // 消音スイッチへの対処と resume は，タップの処理の中で同期的に呼ぶ必要がある（await の前に置く）
  enablePlaybackSession()
  discardStaleContext()
  const context = getContext()
  if (isRunning(context)) return
  try {
    await withTimeout(context.resume(), RESUME_TIMEOUT_MS)
  } catch (error) {
    throw new AudioStartError('音声を開始できませんでした', { cause: error })
  }
  if (!isRunning(context)) {
    throw new AudioStartError(`音声を開始できませんでした（状態: ${context.state}）`)
  }
}

/**
 * 音を鳴らす．startSec は鳴り始めた時点からの秒数．
 * 音声が止まっていれば再開してから鳴らす．iOS はタップの処理の中でないと再開できないため，
 * タップの外では鳴らないことがある（その場合は「もう一度聴く」等のタップで鳴る）．
 * 音源の読み込み前に呼ぶのはプログラムの誤り．Web Audio API が使えなければ AudioStartError を投げる
 */
export function playNotes(notes: readonly ScheduledNote[]): void {
  if (sampleBuffers === null) {
    throw new Error('音源の読み込みが終わる前に再生しようとしました')
  }
  if (isContextStale) {
    // 中断から復帰した後は，専用の案内を出さずに，このタップで音声を作り直す
    enablePlaybackSession()
    discardStaleContext()
  }
  // 作り直しで古い音を止めると番号が進むため，番号は作り直した後に取る
  const requestId = ++playRequestId
  const context = getContext()
  if (isRunning(context)) {
    scheduleNotes(context, notes)
    return
  }
  // 消音スイッチへの対処と resume は，タップの処理の中で同期的に呼ぶ必要がある
  enablePlaybackSession()
  withTimeout(context.resume(), RESUME_TIMEOUT_MS).then(
    () => {
      // 待つ間に別の音を鳴らした・止めた，または作り直した場合は鳴らさない
      if (requestId !== playRequestId || context !== audioContext || !isRunning(context)) return
      scheduleNotes(context, notes)
    },
    (error: unknown) => {
      // タップの外で呼ばれた場合は再開できないのが通常．次のタップで鳴らし直せるため記録だけする
      console.error('音声を再開できませんでした', error)
    },
  )
}

function scheduleNotes(context: AudioContext, notes: readonly ScheduledNote[]): void {
  const buffers = sampleBuffers
  const output = masterGain
  if (buffers === null || output === null) {
    throw new Error('音声の準備が終わる前に再生しようとしました')
  }
  const nowSec = context.currentTime
  for (const note of notes) {
    const playback = planNotePlayback(note, nowSec)
    const buffer = buffers.get(playback.sampleMidi)
    if (buffer === undefined) {
      throw new Error(`音源がありません: ${playback.sampleMidi}`)
    }
    const source = context.createBufferSource()
    source.buffer = buffer
    // 間の音は，最も近い音源の再生速度を変えて作る（SPEC_03「音源」）
    source.playbackRate.value = playback.playbackRate
    const gain = context.createGain()
    gain.gain.setValueAtTime(NOTE_GAIN, playback.startTimeSec)
    gain.gain.setValueAtTime(NOTE_GAIN, playback.releaseTimeSec)
    gain.gain.exponentialRampToValueAtTime(SILENT_GAIN, playback.stopTimeSec)
    source.connect(gain)
    gain.connect(output)
    source.addEventListener('ended', () => {
      activeSources.delete(source)
      gain.disconnect()
    })
    activeSources.add(source)
    source.start(playback.startTimeSec)
    source.stop(playback.stopTimeSec)
  }
}

/** 鳴っている音・鳴らす予定の音をすべて止める（「もう一度聴く」「次へ」で前の音を残さないため） */
export function stopAllNotes(): void {
  // 再開を待っている音も鳴らさない
  playRequestId++
  for (const source of activeSources) {
    // 古い Safari は止め直すと例外を投げる．1 つ失敗しても残りの音は止めたいため，記録して続ける
    try {
      source.stop()
    } catch (error) {
      console.error('音を止められませんでした', error)
    }
  }
  activeSources.clear()
}
