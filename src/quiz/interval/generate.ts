// 音程の問題の生成（SPEC_02「共通仕様」の「出題」・「音程」）

import { INTERVAL_SEMITONES } from '../music/interval.ts'
import type { IntervalKey } from '../music/interval.ts'
import { pickRandom } from '../music/random.ts'
import type { Random } from '../music/random.ts'
import { INTERVAL_RANGES } from '../music/range.ts'
import type { ScheduledNote } from '../music/scheduledNote.ts'
import type { IntervalDirection, IntervalSettings } from './settings.ts'

export type IntervalQuestionDetail = {
  /** 1 音目の高さ（下行では高い方の音） */
  readonly firstMidi: number
  readonly direction: IntervalDirection
}

export type IntervalQuestion = {
  readonly training: 'interval'
  readonly questionKey: IntervalKey
  readonly notes: readonly ScheduledNote[]
  readonly detail: IntervalQuestionDetail
}

// SPEC_02「音程」: 上行・下行は 1 音目を 1.0 秒，続けて 2 音目を 1.0 秒．同時は 2 音を 1.5 秒
const MELODIC_NOTE_SEC = 1.0
const HARMONIC_NOTE_SEC = 1.5

/**
 * 1 音目・音程・鳴らし方から鳴らす音を作る．
 * 回答後に選択肢をタップしたとき（同じ 1 音目・同じ鳴らし方で別の音程を鳴らす）にも使う
 */
export function buildIntervalNotes(
  firstMidi: number,
  intervalKey: IntervalKey,
  direction: IntervalDirection,
): ScheduledNote[] {
  const semitones = INTERVAL_SEMITONES[intervalKey]
  switch (direction) {
    case 'ascending':
      return [
        { midi: firstMidi, startSec: 0, durationSec: MELODIC_NOTE_SEC },
        { midi: firstMidi + semitones, startSec: MELODIC_NOTE_SEC, durationSec: MELODIC_NOTE_SEC },
      ]
    case 'descending':
      return [
        { midi: firstMidi, startSec: 0, durationSec: MELODIC_NOTE_SEC },
        { midi: firstMidi - semitones, startSec: MELODIC_NOTE_SEC, durationSec: MELODIC_NOTE_SEC },
      ]
    case 'harmonic':
      return [
        { midi: firstMidi, startSec: 0, durationSec: HARMONIC_NOTE_SEC },
        { midi: firstMidi + semitones, startSec: 0, durationSec: HARMONIC_NOTE_SEC },
      ]
  }
}

/** 2 音のうち低い方の音の高さ（「同じ問題」の判定と音域の計算に使う） */
function lowerMidiOf(question: IntervalQuestion): number {
  return Math.min(...question.notes.map((note) => note.midi))
}

/** 低い方の音として選べる高さの一覧（2 音とも音域に収まるもの） */
function lowerMidiCandidates(intervalKey: IntervalKey, settings: IntervalSettings): number[] {
  const range = INTERVAL_RANGES[settings.range]
  const highestLower = range.highMidi - INTERVAL_SEMITONES[intervalKey]
  const candidates: number[] = []
  for (let midi = range.lowMidi; midi <= highestLower; midi++) {
    candidates.push(midi)
  }
  return candidates
}

/**
 * 設定に沿って音程の問題を 1 つ作る．
 * previous には直前の問題を渡す（同じ問題を 2 問続けて出さないため．最初の問題では null）
 */
export function generateIntervalQuestion(
  settings: IntervalSettings,
  random: Random,
  previous: IntervalQuestion | null,
): IntervalQuestion {
  if (settings.intervals.length === 0 || settings.directions.length === 0) {
    throw new Error('出題する音程と鳴らし方を 1 つ以上指定してください')
  }
  // SPEC_02「出題」: 同じ問題（種類と音の高さの両方が同じ）は 2 問続けて出さない．
  // 直前と同じ種類では直前と同じ高さを候補から外し，候補が残らない種類は選ばない
  const choices = settings.intervals
    .map((intervalKey) => ({
      intervalKey,
      lowerMidis: lowerMidiCandidates(intervalKey, settings).filter(
        (midi) =>
          previous === null ||
          previous.questionKey !== intervalKey ||
          lowerMidiOf(previous) !== midi,
      ),
    }))
    .filter((choice) => choice.lowerMidis.length > 0)
  if (choices.length === 0) {
    throw new Error('設定した音域では出題できる音程がありません')
  }

  const { intervalKey, lowerMidis } = pickRandom(random, choices)
  const lowerMidi = pickRandom(random, lowerMidis)
  const direction = pickRandom(random, settings.directions)
  const firstMidi =
    direction === 'descending' ? lowerMidi + INTERVAL_SEMITONES[intervalKey] : lowerMidi
  return {
    training: 'interval',
    questionKey: intervalKey,
    notes: buildIntervalNotes(firstMidi, intervalKey, direction),
    detail: { firstMidi, direction },
  }
}
