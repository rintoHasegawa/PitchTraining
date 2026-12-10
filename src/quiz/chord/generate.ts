// 和音の種類の問題の生成（SPEC_02「共通仕様」の「出題」・「和音の種類」）

import { buildChordMidis, chordInversionCount } from '../music/chord.ts'
import type { ChordKey } from '../music/chord.ts'
import { isSameMidis } from '../music/note.ts'
import { pickRandom } from '../music/random.ts'
import type { Random } from '../music/random.ts'
import { CHORD_ROOT_RANGES, PIANO_RANGE, isInRange } from '../music/range.ts'
import type { ScheduledNote } from '../music/scheduledNote.ts'
import type { ChordDirection, ChordSettings } from './settings.ts'

export type ChordQuestionDetail = {
  /** 根音の高さ（転回形でも和音の根音．一番下の音とは限らない） */
  readonly rootMidi: number
  /** 転回形（0 = 基本形，n = 第 n 転回形） */
  readonly inversion: number
  readonly direction: ChordDirection
}

export type ChordQuestion = {
  readonly training: 'chord'
  readonly questionKey: ChordKey
  readonly notes: readonly ScheduledNote[]
  readonly detail: ChordQuestionDetail
}

// SPEC_02「和音の種類」: 同時では全部の音を 2.0 秒．分散では 0.4 秒間隔で重ね，最後の音から 1.5 秒
const HARMONIC_SEC = 2.0
const ARPEGGIO_INTERVAL_SEC = 0.4
const ARPEGGIO_LAST_SEC = 1.5

/**
 * 根音・和音・転回形・鳴らし方から鳴らす音を作る．
 * 分散では，先に鳴らした音も最後の音と同時に鳴り終わるよう伸ばす（音を重ねていくため）
 */
export function buildChordNotes(
  rootMidi: number,
  chordKey: ChordKey,
  inversion: number,
  direction: ChordDirection,
): ScheduledNote[] {
  const midis = buildChordMidis(rootMidi, chordKey, inversion)
  switch (direction) {
    case 'harmonic':
      return midis.map((midi) => ({ midi, startSec: 0, durationSec: HARMONIC_SEC }))
    case 'arpeggio':
      // 残りの音の数から長さを求める（終了時刻からの引き算だと最後の音が 1.5 秒ちょうどにならないため）
      return midis.map((midi, index) => ({
        midi,
        startSec: index * ARPEGGIO_INTERVAL_SEC,
        durationSec: (midis.length - 1 - index) * ARPEGGIO_INTERVAL_SEC + ARPEGGIO_LAST_SEC,
      }))
  }
}

/**
 * 聴き比べで使う転回形．三和音には第 3 転回形が無いため，
 * 四和音の第 3 転回形の問題で三和音を鳴らすときは第 2 転回形にする
 */
function comparisonInversion(chordKey: ChordKey, inversion: number): number {
  return Math.min(inversion, chordInversionCount(chordKey) - 1)
}

/**
 * 回答後に選択肢をタップしたときに鳴らす音を作る．
 * 問題と同じ根音・同じ鳴らし方・同じ転回形で，その和音を鳴らす
 */
export function buildChordComparisonNotes(
  question: ChordQuestion,
  chordKey: ChordKey,
): ScheduledNote[] {
  const { rootMidi, inversion, direction } = question.detail
  return buildChordNotes(rootMidi, chordKey, comparisonInversion(chordKey, inversion), direction)
}

function fitsPianoRange(midis: readonly number[]): boolean {
  return midis.every((midi) => isInRange(midi, PIANO_RANGE))
}

/**
 * 根音として選べる高さの一覧．問題の音だけでなく，聴き比べで鳴らす
 * 出題中の全和音（同じ根音・同じ転回形）も C2〜C6 に収まるものに限る（SPEC_02「音」）
 */
function rootMidiCandidates(inversion: number, settings: ChordSettings): number[] {
  const range = CHORD_ROOT_RANGES[settings.range]
  const candidates: number[] = []
  for (let rootMidi = range.lowMidi; rootMidi <= range.highMidi; rootMidi++) {
    const isAllFit = settings.chords.every((chordKey) =>
      fitsPianoRange(buildChordMidis(rootMidi, chordKey, comparisonInversion(chordKey, inversion))),
    )
    if (isAllFit) candidates.push(rootMidi)
  }
  return candidates
}

function inversionsOf(chordKey: ChordKey, settings: ChordSettings): number[] {
  if (settings.inversionMode === 'rootPosition') return [0]
  return Array.from({ length: chordInversionCount(chordKey) }, (_, inversion) => inversion)
}

/**
 * 設定に沿って和音の問題を 1 つ作る．
 * previous には直前の問題を渡す（同じ問題を 2 問続けて出さないため．最初の問題では null）
 */
export function generateChordQuestion(
  settings: ChordSettings,
  random: Random,
  previous: ChordQuestion | null,
): ChordQuestion {
  if (settings.chords.length === 0 || settings.directions.length === 0) {
    throw new Error('出題する和音と鳴らし方を 1 つ以上指定してください')
  }
  const previousKey = previous?.questionKey ?? null
  const previousMidis =
    previous === null
      ? null
      : buildChordMidis(previous.detail.rootMidi, previous.questionKey, previous.detail.inversion)
  // 根音の候補は転回形と設定だけで決まり，和音の種類には依らないため，転回形ごとに 1 回だけ求める
  const candidatesByInversion = new Map<number, readonly number[]>()
  const candidatesOf = (inversion: number): readonly number[] => {
    let candidates = candidatesByInversion.get(inversion)
    if (candidates === undefined) {
      candidates = rootMidiCandidates(inversion, settings)
      candidatesByInversion.set(inversion, candidates)
    }
    return candidates
  }
  // SPEC_02「出題」: 同じ問題（種類と音の高さの両方が同じ）は 2 問続けて出さない．
  // 直前と同じ和音では直前と同じ音の組を候補から外し，候補が残らない転回形・和音は選ばない
  const choices = settings.chords
    .map((chordKey) => ({
      chordKey,
      inversions: inversionsOf(chordKey, settings)
        .map((inversion) => ({
          inversion,
          rootMidis: candidatesOf(inversion).filter(
            (rootMidi) =>
              previousMidis === null ||
              previousKey !== chordKey ||
              !isSameMidis(previousMidis, buildChordMidis(rootMidi, chordKey, inversion)),
          ),
        }))
        .filter((choice) => choice.rootMidis.length > 0),
    }))
    .filter((choice) => choice.inversions.length > 0)
  if (choices.length === 0) {
    throw new Error('設定した音域では出題できる和音がありません')
  }

  // SPEC_02「和音の種類」: 転回形を含む場合は，基本形と各転回形から等しい確率で選ぶ
  const { chordKey, inversions } = pickRandom(random, choices)
  const { inversion, rootMidis } = pickRandom(random, inversions)
  const rootMidi = pickRandom(random, rootMidis)
  const direction = pickRandom(random, settings.directions)
  return {
    training: 'chord',
    questionKey: chordKey,
    notes: buildChordNotes(rootMidi, chordKey, inversion, direction),
    detail: { rootMidi, inversion, direction },
  }
}
