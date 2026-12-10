// 和音の定義（SPEC_02「和音の種類」・SPEC_03「問題の表現」）

import { SEMITONES_PER_OCTAVE } from './note.ts'

/** 和音の正解のキー．SPEC_02 の表の順に並べる（選択肢の並び順にも使う） */
export const CHORD_KEYS = [
  'maj',
  'min',
  'dim',
  'aug',
  'sus4',
  'maj7',
  '7',
  'm7',
  'm7b5',
  'dim7',
] as const
export type ChordKey = (typeof CHORD_KEYS)[number]

/** 構成音（根音からの半音数．低い順） */
export const CHORD_TONES: Readonly<Record<ChordKey, readonly number[]>> = {
  maj: [0, 4, 7],
  min: [0, 3, 7],
  dim: [0, 3, 6],
  aug: [0, 4, 8],
  sus4: [0, 5, 7],
  maj7: [0, 4, 7, 11],
  '7': [0, 4, 7, 10],
  m7: [0, 3, 7, 10],
  m7b5: [0, 3, 6, 10],
  dim7: [0, 3, 6, 9],
}

export const CHORD_NAMES: Readonly<Record<ChordKey, string>> = {
  maj: 'メジャー',
  min: 'マイナー',
  dim: 'ディミニッシュ',
  aug: 'オーギュメント',
  sus4: 'サスフォー',
  maj7: 'メジャーセブンス',
  '7': 'セブンス',
  m7: 'マイナーセブンス',
  m7b5: 'マイナーセブンスフラットファイブ',
  dim7: 'ディミニッシュセブンス',
}

/** ボタンに併記する短縮形（SPEC_02「和音の種類」: 「マイナーセブンス（m7）」） */
export const CHORD_SYMBOLS: Readonly<Record<ChordKey, string>> = {
  maj: 'M',
  min: 'm',
  dim: 'dim',
  aug: 'aug',
  sus4: 'sus4',
  maj7: 'M7',
  '7': '7',
  m7: 'm7',
  m7b5: 'm7♭5',
  dim7: 'dim7',
}

export function isChordKey(value: unknown): value is ChordKey {
  return CHORD_KEYS.some((key) => key === value)
}

/** 転回形の数（基本形を含む）．構成音の数と同じ */
export function chordInversionCount(chordKey: ChordKey): number {
  return CHORD_TONES[chordKey].length
}

/**
 * 根音と転回形から，鳴らす音（MIDI ノート番号．低い順）を求める．
 * 第 n 転回形は，下から n 個の音を 1 オクターブ上げる（inversion = 0 が基本形）
 */
export function buildChordMidis(rootMidi: number, chordKey: ChordKey, inversion: number): number[] {
  const tones = CHORD_TONES[chordKey]
  if (!Number.isInteger(inversion) || inversion < 0 || inversion >= tones.length) {
    throw new Error(`転回形が不正です: ${chordKey} の ${inversion}`)
  }
  return tones
    .map((tone, index) => rootMidi + tone + (index < inversion ? SEMITONES_PER_OCTAVE : 0))
    .sort((a, b) => a - b)
}
