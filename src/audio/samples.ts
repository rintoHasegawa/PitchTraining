// ピアノ音源の一覧と，鳴らしたい高さに使う音源の選び方（SPEC_03「音源」）

import { midiToNoteName } from '../quiz/music/note.ts'
import { PIANO_RANGE } from '../quiz/music/range.ts'
import type { ScheduledNote } from '../quiz/music/scheduledNote.ts'

// SPEC_03「音源」: C2〜C6 を短 3 度おき（C・D#・F#・A）に同梱する
const SAMPLE_STEP_SEMITONES = 3
const SEMITONES_PER_OCTAVE = 12

/** 同梱している音源の高さ（MIDI ノート番号．低い順） */
export const SAMPLE_MIDIS: readonly number[] = Array.from(
  { length: (PIANO_RANGE.highMidi - PIANO_RANGE.lowMidi) / SAMPLE_STEP_SEMITONES + 1 },
  (_, index) => PIANO_RANGE.lowMidi + index * SAMPLE_STEP_SEMITONES,
)

// 選択肢をタップして聴き比べるとき（SPEC_02「音程」）は，問題の音域の外の音を鳴らすことがある．
// 端の音源の再生速度を変えれば鳴らせるため，使用する音域から 1 オクターブ外までは受け付ける
const PLAYABLE_LOW_MIDI = PIANO_RANGE.lowMidi - SEMITONES_PER_OCTAVE
const PLAYABLE_HIGH_MIDI = PIANO_RANGE.highMidi + SEMITONES_PER_OCTAVE

/** 音源のファイル名（拡張子なし）．`#` は URL で扱いにくいため `s` で表す（`Ds4`） */
export function sampleFileName(sampleMidi: number): string {
  return midiToNoteName(sampleMidi).replace('#', 's')
}

/**
 * 音源の URL．GitHub Pages では /PitchTraining/ 配下で配信されるため，vite の base を前に付ける．
 * baseUrl は `import.meta.env.BASE_URL`（末尾が `/`）を渡す
 */
export function sampleUrl(sampleMidi: number, baseUrl: string): string {
  return `${baseUrl}samples/piano/${sampleFileName(sampleMidi)}.mp3`
}

export type SampleChoice = {
  /** 使う音源の高さ */
  readonly sampleMidi: number
  /** 再生速度（1 で音源そのままの高さ．半音上げるごとに 2^(1/12) 倍） */
  readonly playbackRate: number
}

/** 指定した高さに最も近い音源と，その高さにするための再生速度を求める */
export function chooseSample(midi: number): SampleChoice {
  if (!Number.isInteger(midi) || midi < PLAYABLE_LOW_MIDI || midi > PLAYABLE_HIGH_MIDI) {
    throw new Error(`鳴らせない高さです: ${midi}`)
  }
  const sampleMidi = SAMPLE_MIDIS.reduce((nearest, candidate) =>
    Math.abs(candidate - midi) < Math.abs(nearest - midi) ? candidate : nearest,
  )
  return {
    sampleMidi,
    playbackRate: 2 ** ((midi - sampleMidi) / SEMITONES_PER_OCTAVE),
  }
}

// 鳴らし始めの予約が処理より先に過ぎないよう，わずかに後ろへずらす
const START_DELAY_SEC = 0.05
// SPEC_02「共通仕様」: 鳴り終わりは自然に減衰させる（ぶつ切りにせず，この時間で音量を下げる）
export const RELEASE_SEC = 0.3

export type NotePlayback = SampleChoice & {
  /** AudioContext の時刻で，鳴らし始める時刻 */
  readonly startTimeSec: number
  /** 音量を下げ始める時刻（指定の長さの終わり） */
  readonly releaseTimeSec: number
  /** 音を止める時刻（減衰の終わり） */
  readonly stopTimeSec: number
}

/** 鳴らす音 1 つを，どの音源で・いつからいつまで鳴らすかに変換する（nowSec は AudioContext の現在時刻） */
export function planNotePlayback(note: ScheduledNote, nowSec: number): NotePlayback {
  if (note.startSec < 0 || note.durationSec <= 0) {
    throw new Error(`鳴らす時刻・長さが不正です: ${note.startSec} 秒から ${note.durationSec} 秒`)
  }
  const startTimeSec = nowSec + START_DELAY_SEC + note.startSec
  const releaseTimeSec = startTimeSec + note.durationSec
  return {
    ...chooseSample(note.midi),
    startTimeSec,
    releaseTimeSec,
    stopTimeSec: releaseTimeSec + RELEASE_SEC,
  }
}
