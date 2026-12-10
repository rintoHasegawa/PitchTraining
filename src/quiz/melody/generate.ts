// メロディの聴き取りの問題の生成（SPEC_02「共通仕様」の「出題」・「メロディの聴き取り」）

import { midiToNoteName } from '../music/note.ts'
import { pickRandom } from '../music/random.ts'
import type { Random } from '../music/random.ts'
import type { ScheduledNote } from '../music/scheduledNote.ts'
import type { MelodyLeapLimit, MelodyLength, MelodySettings, MelodyTempo } from './settings.ts'

export type MelodyKey = `len${MelodyLength}`

export type MelodyQuestionDetail = {
  /** 正解の音の並び（MIDI ノート番号） */
  readonly midis: readonly number[]
  readonly tempo: MelodyTempo
  /** 1 音目を表示し，入力済みとして扱うか */
  readonly isFirstNoteShown: boolean
}

export type MelodyQuestion = {
  readonly training: 'melody'
  readonly questionKey: MelodyKey
  readonly notes: readonly ScheduledNote[]
  readonly detail: MelodyQuestionDetail
}

/** 使う音（SPEC_02: ハ長調，C4〜C5 の白鍵 8 音．低い順）．回答の音名ボタンにも使う */
export const MELODY_MIDIS: readonly number[] = [60, 62, 64, 65, 67, 69, 71, 72]

/**
 * 跳躍の上限を，白鍵の音階上で動ける段数で表す（同じ音 = 0 段，隣の音 = 1 段）．
 * 3 度は 2 段，5 度は 4 段，オクターブは 7 段（音の数え方で 1 度 = 同じ音のため 1 を引く）
 */
const LEAP_LIMIT_STEPS: Readonly<Record<MelodyLeapLimit, number>> = {
  third: 2,
  fifth: 4,
  octave: 7,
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

function generateMidis(settings: MelodySettings, random: Random): number[] {
  const maxSteps = LEAP_LIMIT_STEPS[settings.leapLimit]
  const indexes = [
    pickRandom(
      random,
      MELODY_MIDIS.map((_, index) => index),
    ),
  ]
  while (indexes.length < settings.length) {
    const previousIndex = indexes[indexes.length - 1]
    // 同じ音（0 段）も候補に含める（SPEC_02: 同じ音の連続も出題する）
    const candidates = MELODY_MIDIS.map((_, index) => index).filter(
      (index) => Math.abs(index - previousIndex) <= maxSteps,
    )
    indexes.push(pickRandom(random, candidates))
  }
  return indexes.map((index) => MELODY_MIDIS[index])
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
    const midis = generateMidis(settings, random)
    if (previous !== null && isSameMidis(previous.detail.midis, midis)) continue
    return {
      training: 'melody',
      questionKey: `len${settings.length}`,
      notes: buildMelodyNotes(midis, settings.tempo),
      detail: { midis, tempo: settings.tempo, isFirstNoteShown: settings.isFirstNoteShown },
    }
  }
  throw new Error('直前と異なるメロディを作れませんでした')
}
