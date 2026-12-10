// 音域の定義（SPEC_02 の各練習の「音域」）．端の音を含む

/** 音域（MIDI ノート番号．lowMidi・highMidi を含む） */
export type MidiRange = {
  readonly lowMidi: number
  readonly highMidi: number
}

const C2 = 36
const C3 = 48
/** 4 オクターブ目の C（C4．中央のド） */
export const C4_MIDI = 60
const B4 = 71
const C5 = 72
const B5 = 83
const C6 = 84

/** 使用する音域全体（SPEC_02「共通仕様」: C2〜C6） */
export const PIANO_RANGE: MidiRange = { lowMidi: C2, highMidi: C6 }

export const RANGE_KEYS = ['narrow', 'normal', 'wide'] as const
export type RangeKey = (typeof RANGE_KEYS)[number]

export const RANGE_NAMES: Readonly<Record<RangeKey, string>> = {
  narrow: '狭い',
  normal: 'ふつう',
  wide: '広い',
}

/** 音程の音域（SPEC_02「音程」） */
export const INTERVAL_RANGES: Readonly<Record<RangeKey, MidiRange>> = {
  narrow: { lowMidi: C4_MIDI, highMidi: C5 },
  normal: { lowMidi: C3, highMidi: C5 },
  wide: { lowMidi: C2, highMidi: C6 },
}

/** 単音の音名当ての音域（SPEC_02「単音の音名当て」） */
export const NOTE_RANGES: Readonly<Record<RangeKey, MidiRange>> = {
  narrow: { lowMidi: C4_MIDI, highMidi: B4 },
  normal: { lowMidi: C3, highMidi: B4 },
  wide: { lowMidi: C2, highMidi: B5 },
}

/** 和音の根音の音域は「広い」を持たない（SPEC_02「和音の種類」） */
export const CHORD_ROOT_RANGE_KEYS = ['narrow', 'normal'] as const
export type ChordRootRangeKey = (typeof CHORD_ROOT_RANGE_KEYS)[number]

export const CHORD_ROOT_RANGES: Readonly<Record<ChordRootRangeKey, MidiRange>> = {
  narrow: { lowMidi: C4_MIDI, highMidi: B4 },
  normal: { lowMidi: C3, highMidi: B4 },
}

/** メロディで使う音域（SPEC_02「メロディの聴き取り」: C4〜C5） */
export const MELODY_RANGE: MidiRange = { lowMidi: C4_MIDI, highMidi: C5 }

export function isRangeKey(value: unknown): value is RangeKey {
  return RANGE_KEYS.some((key) => key === value)
}

export function isInRange(midi: number, range: MidiRange): boolean {
  return midi >= range.lowMidi && midi <= range.highMidi
}
