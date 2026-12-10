// 単音の音名当ての問題の生成（SPEC_02「共通仕様」の「出題」・「単音の音名当て」）

import { PITCH_CLASSES, SEMITONES_PER_OCTAVE, midiToPitchClass } from '../music/note.ts'
import type { PitchClass } from '../music/note.ts'
import { pickRandom } from '../music/random.ts'
import type { Random } from '../music/random.ts'
import { C4_MIDI, NOTE_RANGES } from '../music/range.ts'
import type { ScheduledNote } from '../music/scheduledNote.ts'
import type { NoteSettings } from './settings.ts'

export type NoteQuestionDetail = {
  /** 問題の音の高さ */
  readonly midi: number
  readonly hasReference: boolean
}

export type NoteQuestion = {
  readonly training: 'note'
  readonly questionKey: PitchClass
  readonly notes: readonly ScheduledNote[]
  readonly detail: NoteQuestionDetail
}

// SPEC_02「単音の音名当て」: 基準音 C4 を 1.0 秒鳴らし，0.5 秒空けてから問題の音を鳴らす
const REFERENCE_MIDI = C4_MIDI
const REFERENCE_SEC = 1.0
const REFERENCE_GAP_SEC = 0.5
// SPEC_02「音」: 1 音の長さは 1.0 秒を基本とする
const NOTE_SEC = 1.0

/** 問題の音の高さと基準音の有無から鳴らす音を作る（「もう一度聴く」でも基準音から鳴らす） */
export function buildNoteNotes(midi: number, hasReference: boolean): ScheduledNote[] {
  if (!hasReference) {
    return [{ midi, startSec: 0, durationSec: NOTE_SEC }]
  }
  return [
    { midi: REFERENCE_MIDI, startSec: 0, durationSec: REFERENCE_SEC },
    { midi, startSec: REFERENCE_SEC + REFERENCE_GAP_SEC, durationSec: NOTE_SEC },
  ]
}

/**
 * 回答後に選択肢をタップしたときに鳴らす音を作る．
 * 問題と同じオクターブ（C から B まで）で，その音名の音を 1 つ鳴らす（基準音は鳴らさない）
 */
export function buildNoteComparisonNotes(
  question: NoteQuestion,
  pitchClass: PitchClass,
): ScheduledNote[] {
  const octaveBaseMidi = question.detail.midi - (question.detail.midi % SEMITONES_PER_OCTAVE)
  const midi = octaveBaseMidi + PITCH_CLASSES.indexOf(pitchClass)
  return [{ midi, startSec: 0, durationSec: NOTE_SEC }]
}

/** その音名で音域に収まる高さの一覧 */
function midiCandidates(pitchClass: PitchClass, settings: NoteSettings): number[] {
  const range = NOTE_RANGES[settings.range]
  const candidates: number[] = []
  for (let midi = range.lowMidi; midi <= range.highMidi; midi++) {
    if (midiToPitchClass(midi) === pitchClass) candidates.push(midi)
  }
  return candidates
}

/**
 * 設定に沿って単音の問題を 1 つ作る．
 * previous には直前の問題を渡す（同じ問題を 2 問続けて出さないため．最初の問題では null）
 */
export function generateNoteQuestion(
  settings: NoteSettings,
  random: Random,
  previous: NoteQuestion | null,
): NoteQuestion {
  if (settings.pitchClasses.length === 0) {
    throw new Error('出題する音名を 1 つ以上指定してください')
  }
  // SPEC_02「出題」: 同じ問題（音名と音の高さの両方が同じ）は 2 問続けて出さない．
  // 直前と同じ音名では直前と同じ高さを候補から外し，候補が残らない音名は選ばない
  // （音域が 1 オクターブの「狭い」では，直前と同じ音名は出ない）
  const choices = settings.pitchClasses
    .map((pitchClass) => ({
      pitchClass,
      midis: midiCandidates(pitchClass, settings).filter(
        (midi) =>
          previous === null || previous.questionKey !== pitchClass || previous.detail.midi !== midi,
      ),
    }))
    .filter((choice) => choice.midis.length > 0)
  if (choices.length === 0) {
    throw new Error('設定した音域では出題できる音名がありません')
  }

  const { pitchClass, midis } = pickRandom(random, choices)
  const midi = pickRandom(random, midis)
  return {
    training: 'note',
    questionKey: pitchClass,
    notes: buildNoteNotes(midi, settings.hasReference),
    detail: { midi, hasReference: settings.hasReference },
  }
}
