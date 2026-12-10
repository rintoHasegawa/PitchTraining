// 画面のテスト用の音層（src/audio/player.ts）の差し替え．jsdom には Web Audio API が無いため，
// 「音声が開始されているか」「音源の読み込みが終わったか」を切り替えられるようにし，鳴らした音を記録する．
// 使い方: テストファイルで vi.mock('<相対パス>/audio/player.ts', () => import('<相対パス>/test/homePracticeAudioMock.ts'))

import { AudioStartError, SampleLoadError } from '../audio/errors.ts'
import type { ScheduledNote } from '../quiz/music/scheduledNote.ts'

type LoadMode = 'succeed' | 'fail' | 'pending'

type PendingLoad = {
  readonly resolve: () => void
  readonly reject: (error: unknown) => void
}

type AudioMockState = {
  /** 音声が開始されているか（false のとき playNotes は AudioStartError を投げる） */
  isRunning: boolean
  /** startAudio を呼んだときに開始できるか */
  canStart: boolean
  /** startAudio を待たせるか（finishAudioStart で完了させる） */
  isStartHeld: boolean
  pendingStarts: (() => void)[]
  isSamplesLoaded: boolean
  /** loadSamples の結果（pending は finishSampleLoading / failSampleLoading で決める） */
  loadMode: LoadMode
  /** 鳴らした音（playNotes の呼び出しごと） */
  played: ScheduledNote[][]
  pendingLoads: PendingLoad[]
}

const state: AudioMockState = {
  isRunning: true,
  canStart: true,
  isStartHeld: false,
  pendingStarts: [],
  isSamplesLoaded: true,
  loadMode: 'succeed',
  played: [],
  pendingLoads: [],
}

/** 各テストの前に呼ぶ（音声は開始済み・音源は読み込み済みの状態に戻す） */
export function resetAudioMock(): void {
  state.isRunning = true
  state.canStart = true
  state.isStartHeld = false
  state.pendingStarts = []
  state.isSamplesLoaded = true
  state.loadMode = 'succeed'
  state.played = []
  state.pendingLoads = []
}

export function setAudioRunning(isRunning: boolean): void {
  state.isRunning = isRunning
}

export function setAudioCanStart(canStart: boolean): void {
  state.canStart = canStart
}

/** 次からの startAudio を待たせる（iOS で音声の再開に時間がかかる状況．finishAudioStart で完了させる） */
export function holdAudioStart(): void {
  state.isStartHeld = true
}

/** 待たせている startAudio を成功させる */
export function finishAudioStart(): void {
  state.isStartHeld = false
  state.isRunning = true
  for (const resolve of state.pendingStarts.splice(0)) resolve()
}

/** 音源を未読み込みにし，次の loadSamples の結果を決める */
export function setSampleLoadMode(mode: LoadMode): void {
  state.isSamplesLoaded = false
  state.loadMode = mode
}

/** 鳴らした音の記録（古い順） */
export function playedNotes(): readonly (readonly ScheduledNote[])[] {
  return state.played
}

/** 最後に鳴らした音 */
export function lastPlayedNotes(): readonly ScheduledNote[] | undefined {
  return state.played.at(-1)
}

/** 待たせている読み込みを成功させる */
export function finishSampleLoading(): void {
  state.isSamplesLoaded = true
  state.loadMode = 'succeed'
  for (const load of state.pendingLoads.splice(0)) load.resolve()
}

/** 待たせている読み込みを失敗させる */
export function failSampleLoading(): void {
  for (const load of state.pendingLoads.splice(0)) {
    load.reject(new SampleLoadError('音源の読み込みに失敗しました'))
  }
}

// ここから下は src/audio/player.ts と同じ名前で公開する差し替え

export function loadSamples(): Promise<void> {
  switch (state.loadMode) {
    case 'succeed':
      state.isSamplesLoaded = true
      return Promise.resolve()
    case 'fail':
      return Promise.reject(new SampleLoadError('音源の読み込みに失敗しました'))
    case 'pending':
      return new Promise((resolve, reject) => {
        state.pendingLoads.push({ resolve, reject })
      })
  }
}

export function areSamplesLoaded(): boolean {
  return state.isSamplesLoaded
}

export function isAudioRunning(): boolean {
  return state.isRunning
}

export function startAudio(): Promise<void> {
  if (!state.canStart) {
    return Promise.reject(new AudioStartError('音声を開始できませんでした'))
  }
  if (state.isStartHeld) {
    return new Promise((resolve) => {
      state.pendingStarts.push(resolve)
    })
  }
  state.isRunning = true
  return Promise.resolve()
}

export function playNotes(notes: readonly ScheduledNote[]): void {
  if (!state.isRunning) {
    throw new AudioStartError('音声が開始されていません')
  }
  state.played.push([...notes])
}

export function stopAllNotes(): void {
  // 止める音は記録しない（鳴らした音だけを確認する）
}
