// 音の高さは MIDI ノート番号（C4 = 60，A4 = 69）で扱い，表示するときだけ音名に変換する（SPEC_03「問題の表現」）

/** オクターブを除いた音名（12 種類）．シャープで統一する（SPEC_03「問題の表現」） */
export const PITCH_CLASSES = [
  'C',
  'C#',
  'D',
  'D#',
  'E',
  'F',
  'F#',
  'G',
  'G#',
  'A',
  'A#',
  'B',
] as const
export type PitchClass = (typeof PITCH_CLASSES)[number]

/** 音名の表記（SPEC_01「アプリの設定画面」: ドレミ／CDE） */
export const NOTE_NOTATIONS = ['solfege', 'letter'] as const
export type NoteNotation = (typeof NOTE_NOTATIONS)[number]

const SOLFEGE_NAMES: Record<PitchClass, string> = {
  C: 'ド',
  'C#': 'ド#',
  D: 'レ',
  'D#': 'レ#',
  E: 'ミ',
  F: 'ファ',
  'F#': 'ファ#',
  G: 'ソ',
  'G#': 'ソ#',
  A: 'ラ',
  'A#': 'ラ#',
  B: 'シ',
}

/** 1 オクターブの半音の数 */
export const SEMITONES_PER_OCTAVE = 12
// MIDI ノート番号 0 が C-1 になるため，オクターブ番号は 1 ずれる
const MIDI_OCTAVE_OFFSET = 1
const NOTE_NAME_PATTERN = /^([A-G]#?)(-?\d+)$/

function assertMidi(midi: number): void {
  if (!Number.isInteger(midi) || midi < 0 || midi > 127) {
    throw new Error(`MIDI ノート番号が不正です: ${midi}`)
  }
}

export function isPitchClass(value: string): value is PitchClass {
  return PITCH_CLASSES.some((pitchClass) => pitchClass === value)
}

/** 音の並び（MIDI ノート番号）が同じか（同じ問題を続けて出さないための比較に使う） */
export function isSameMidis(a: readonly number[], b: readonly number[]): boolean {
  return a.length === b.length && a.every((midi, index) => midi === b[index])
}

export function midiToPitchClass(midi: number): PitchClass {
  assertMidi(midi)
  return PITCH_CLASSES[midi % SEMITONES_PER_OCTAVE]
}

/** オクターブ番号（C4 = 中央のド の「4」） */
export function midiToOctave(midi: number): number {
  assertMidi(midi)
  return Math.floor(midi / SEMITONES_PER_OCTAVE) - MIDI_OCTAVE_OFFSET
}

/** MIDI ノート番号をオクターブ番号付きの音名（`C4`・`F#3`）にする */
export function midiToNoteName(midi: number): string {
  return `${midiToPitchClass(midi)}${midiToOctave(midi)}`
}

/** オクターブ番号付きの音名（`C4`・`F#3`）を MIDI ノート番号にする */
export function noteNameToMidi(noteName: string): number {
  const match = NOTE_NAME_PATTERN.exec(noteName)
  if (!match || !isPitchClass(match[1])) {
    throw new Error(`音名が不正です: ${noteName}`)
  }
  const midi =
    (Number(match[2]) + MIDI_OCTAVE_OFFSET) * SEMITONES_PER_OCTAVE + PITCH_CLASSES.indexOf(match[1])
  assertMidi(midi)
  return midi
}

/** 音名を画面に表示する文字列にする（`ド#` または `C#`） */
export function formatPitchClass(pitchClass: PitchClass, notation: NoteNotation): string {
  return notation === 'solfege' ? SOLFEGE_NAMES[pitchClass] : pitchClass
}

/** MIDI ノート番号を，オクターブ番号付きで画面に表示する文字列にする（`ド4` または `C4`） */
export function formatMidi(midi: number, notation: NoteNotation): string {
  return `${formatPitchClass(midiToPitchClass(midi), notation)}${midiToOctave(midi)}`
}
