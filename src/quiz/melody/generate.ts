// メロディの聴き取りの問題の生成（SPEC_02「共通仕様」の「出題」・「メロディの聴き取り」）

import { midiToNoteName } from '../music/note.ts'
import { pickRandom } from '../music/random.ts'
import type { Random } from '../music/random.ts'
import type { ScheduledNote } from '../music/scheduledNote.ts'
import type {
  MelodyLeapLimit,
  MelodyLength,
  MelodyRange,
  MelodyScale,
  MelodySettings,
  MelodyTempo,
} from './settings.ts'

export type MelodyKey = `len${MelodyLength}`

export type MelodyQuestionDetail = {
  /** 正解の音の並び（MIDI ノート番号） */
  readonly midis: readonly number[]
  readonly tempo: MelodyTempo
  /** 1 音目を表示し，入力済みとして扱うか */
  readonly isFirstNoteShown: boolean
  readonly scale: MelodyScale
  /** 主音（音名の番号．C = 0〜B = 11）．半音階では常に C（0） */
  readonly tonicPc: number
  readonly range: MelodyRange
}

export type MelodyQuestion = {
  readonly training: 'melody'
  readonly questionKey: MelodyKey
  readonly notes: readonly ScheduledNote[]
  readonly detail: MelodyQuestionDetail
}

// SPEC_02「メロディの聴き取り」: 長音階は全全半全全全半，自然短音階は全半全全半全全．半音階は 12 音すべて
const SCALE_DEGREES: Readonly<Record<MelodyScale, readonly number[]>> = {
  major: [0, 2, 4, 5, 7, 9, 11],
  minor: [0, 2, 3, 5, 7, 8, 10],
  chromatic: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
}

const SEMITONES_PER_OCTAVE = 12
/** 4 オクターブ目の C（C4） */
const C4_MIDI = 60

// SPEC_02: 1 オクターブは 4 オクターブ目の主音から，2 オクターブは 3 オクターブ目の主音から．
// どちらも上端は 5 オクターブ目の主音
const RANGE_OCTAVES: Readonly<Record<MelodyRange, number>> = {
  oneOctave: 1,
  twoOctaves: 2,
}

/**
 * 跳躍の上限を，使う音の並び（プール）の上で動ける段数で表す（同じ音 = 0 段，隣の音 = 1 段）．
 * 長音階・短音階は音階上の度数（3 度 = 2 段，5 度 = 4 段，オクターブ = 7 段．1 度 = 同じ音のため 1 を引く）．
 * 半音階は半音の数（3 度 = 4，5 度 = 7，オクターブ = 12）で，プールの段数と一致する
 */
const LEAP_LIMIT_STEPS: Readonly<Record<MelodyScale, Readonly<Record<MelodyLeapLimit, number>>>> = {
  major: { third: 2, fifth: 4, octave: 7 },
  minor: { third: 2, fifth: 4, octave: 7 },
  chromatic: { third: 4, fifth: 7, octave: 12 },
}

// SPEC_02: ハ長調以外の長音階・短音階では，主和音を 1.0 秒鳴らし，0.5 秒空けてからメロディを鳴らす
const TONIC_CHORD_SEC = 1.0
const MELODY_START_SEC = 1.5
// 主和音の構成音（主音からの半音数）．長調はメジャー，短調はマイナー
const TONIC_CHORD_INTERVALS: Readonly<Record<'major' | 'minor', readonly number[]>> = {
  major: [0, 4, 7],
  minor: [0, 3, 7],
}

// SPEC_02「メロディの聴き取り」: 速さは 1 音 1.0 秒／0.6 秒／0.4 秒．すべての音を同じ長さで鳴らす
const TEMPO_NOTE_SEC: Readonly<Record<MelodyTempo, number>> = {
  slow: 1.0,
  normal: 0.6,
  fast: 0.4,
}

// 直前と同じ並びを引き直す回数の上限．並びは最も少ない設定（3 音・3 度まで）でも
// 100 通り以上あるため通常は 1〜2 回で済む．上限は乱数が壊れている場合に止めるため
const MAX_GENERATE_ATTEMPTS = 100

/**
 * 出題に使う音（MIDI ノート番号．低い順）を返す．回答の音名ボタンにも使う．
 * tonicPc は主音の音名の番号（C = 0〜B = 11）
 */
export function melodyPitchPool(scale: MelodyScale, tonicPc: number, range: MelodyRange): number[] {
  if (!Number.isInteger(tonicPc) || tonicPc < 0 || tonicPc >= SEMITONES_PER_OCTAVE) {
    throw new Error(`主音が不正です: ${tonicPc}`)
  }
  const top = C4_MIDI + SEMITONES_PER_OCTAVE + tonicPc
  const bottom = top - RANGE_OCTAVES[range] * SEMITONES_PER_OCTAVE
  const pool: number[] = []
  for (let octaveBase = bottom; octaveBase < top; octaveBase += SEMITONES_PER_OCTAVE) {
    for (const degree of SCALE_DEGREES[scale]) pool.push(octaveBase + degree)
  }
  // 上端の主音を含む
  pool.push(top)
  return pool
}

/** 問題の補足から，出題に使った音（回答の音名ボタン）を復元する */
export function melodyQuestionPool(question: MelodyQuestion): number[] {
  const { scale, tonicPc, range } = question.detail
  return melodyPitchPool(scale, tonicPc, range)
}

/** 調を示す主和音を鳴らすか（ハ長調と半音階では鳴らさない．SPEC_02） */
export function hasTonicChord(scale: MelodyScale, tonicPc: number): boolean {
  if (scale === 'chromatic') return false
  return !(scale === 'major' && tonicPc === 0)
}

/** 主和音（主音は 4 オクターブ目．長調はメジャー，短調はマイナー）を同時に鳴らす音を作る */
function buildTonicChordNotes(scale: 'major' | 'minor', tonicPc: number): ScheduledNote[] {
  return TONIC_CHORD_INTERVALS[scale].map((interval) => ({
    midi: C4_MIDI + tonicPc + interval,
    startSec: 0,
    durationSec: TONIC_CHORD_SEC,
  }))
}

/** 問題の音を作る．必要なら主和音を先に鳴らし，メロディを 1.5 秒から始める */
function buildQuestionNotes(
  midis: readonly number[],
  tempo: MelodyTempo,
  scale: MelodyScale,
  tonicPc: number,
): ScheduledNote[] {
  const melody = buildMelodyNotes(midis, tempo)
  // scale === 'chromatic' は hasTonicChord でも除くが，主和音の種類を絞り込むために明示する
  if (scale === 'chromatic' || !hasTonicChord(scale, tonicPc)) return melody
  return [
    ...buildTonicChordNotes(scale, tonicPc),
    ...melody.map((note) => ({ ...note, startSec: note.startSec + MELODY_START_SEC })),
  ]
}

/** 速さに沿って，音の並びを順に鳴らす音を作る */
export function buildMelodyNotes(midis: readonly number[], tempo: MelodyTempo): ScheduledNote[] {
  const noteSec = TEMPO_NOTE_SEC[tempo]
  return midis.map((midi, index) => ({ midi, startSec: index * noteSec, durationSec: noteSec }))
}

/** 音の並びを回答記録の answerKey 用の文字列（例: `C4,D4,E4`）にする */
export function formatMelodyAnswerKey(midis: readonly number[]): string {
  return midis.map((midi) => midiToNoteName(midi)).join(',')
}

/** 回答の入力を始めるときの入力済みの音（最初の音を表示する場合は 1 音目，しない場合は空） */
export function initialMelodyInput(question: MelodyQuestion): number[] {
  return question.detail.isFirstNoteShown ? [question.detail.midis[0]] : []
}

/** 問題の主音を選ぶ（SPEC_02: 調が C のみ・半音階なら C，ランダムなら 12 の主音から 1 つ） */
function pickTonicPc(settings: MelodySettings, random: Random): number {
  if (settings.keyMode === 'fixed' || settings.scale === 'chromatic') return 0
  return pickRandom(
    random,
    Array.from({ length: SEMITONES_PER_OCTAVE }, (_, pc) => pc),
  )
}

function generateMidis(
  settings: MelodySettings,
  pool: readonly number[],
  random: Random,
): number[] {
  const maxSteps = LEAP_LIMIT_STEPS[settings.scale][settings.leapLimit]
  const allIndexes = pool.map((_, index) => index)
  const indexes = [pickRandom(random, allIndexes)]
  while (indexes.length < settings.length) {
    const previousIndex = indexes[indexes.length - 1]
    // 同じ音（0 段）も候補に含める（SPEC_02: 同じ音の連続も出題する）
    const candidates = allIndexes.filter((index) => Math.abs(index - previousIndex) <= maxSteps)
    indexes.push(pickRandom(random, candidates))
  }
  return indexes.map((index) => pool[index])
}

function isSameMidis(a: readonly number[], b: readonly number[]): boolean {
  return a.length === b.length && a.every((midi, index) => midi === b[index])
}

/**
 * 設定に沿ってメロディの問題を 1 つ作る．
 * previous には直前の問題を渡す（同じ問題を 2 問続けて出さないため．最初の問題では null）
 */
export function generateMelodyQuestion(
  settings: MelodySettings,
  random: Random,
  previous: MelodyQuestion | null,
): MelodyQuestion {
  // SPEC_02「出題」: 同じ問題（音の並びが同じ）は 2 問続けて出さない．同じなら引き直す
  for (let attempt = 0; attempt < MAX_GENERATE_ATTEMPTS; attempt++) {
    const tonicPc = pickTonicPc(settings, random)
    const pool = melodyPitchPool(settings.scale, tonicPc, settings.range)
    const midis = generateMidis(settings, pool, random)
    if (previous !== null && isSameMidis(previous.detail.midis, midis)) continue
    return {
      training: 'melody',
      questionKey: `len${settings.length}`,
      notes: buildQuestionNotes(midis, settings.tempo, settings.scale, tonicPc),
      detail: {
        midis,
        tempo: settings.tempo,
        isFirstNoteShown: settings.isFirstNoteShown,
        scale: settings.scale,
        tonicPc,
        range: settings.range,
      },
    }
  }
  throw new Error('直前と異なるメロディを作れませんでした')
}
