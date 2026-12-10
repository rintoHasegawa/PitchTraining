/**
 * 鳴らす音 1 つ分（SPEC_03「問題の表現」: 音の高さ・開始時刻・長さ）．
 * 開始時刻は鳴らし始めからの秒数．出題層が作り，音層がそのまま再生する
 */
export type ScheduledNote = {
  readonly midi: number
  readonly startSec: number
  readonly durationSec: number
}

/** 鳴らし始めから最後の音が鳴り終わるまでの秒数（音が無ければ 0） */
export function totalDurationSec(notes: readonly ScheduledNote[]): number {
  return notes.reduce((max, note) => Math.max(max, note.startSec + note.durationSec), 0)
}
