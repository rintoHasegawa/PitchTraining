/**
 * 鳴らす音 1 つ分（SPEC_03「問題の表現」: 音の高さ・開始時刻・長さ）．
 * 開始時刻は鳴らし始めからの秒数．出題層が作り，音層がそのまま再生する
 */
export type ScheduledNote = {
  readonly midi: number
  readonly startSec: number
  readonly durationSec: number
}
