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

function getContext(): AudioContext {
  if (audioContext === null) {
    if (typeof AudioContext === 'undefined') {
      throw new AudioStartError('この端末では Web Audio API が使えません')
    }
    audioContext = new AudioContext()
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

/** 音声が鳴らせる状態か（false のときは「タップして音を有効にする」を出す） */
export function isAudioRunning(): boolean {
  return audioContext !== null && isRunning(audioContext)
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
 * 音を鳴らす．startSec は呼び出した時点からの秒数．
 * 音源の読み込み前に呼ぶのはプログラムの誤り．音声が開始されていなければ AudioStartError を投げる
 */
export function playNotes(notes: readonly ScheduledNote[]): void {
  if (sampleBuffers === null || audioContext === null || masterGain === null) {
    throw new Error('音源の読み込みが終わる前に再生しようとしました')
  }
  if (!isRunning(audioContext)) {
    throw new AudioStartError(`音声が開始されていません（状態: ${audioContext.state}）`)
  }
  const context = audioContext
  const output = masterGain
  const buffers = sampleBuffers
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
