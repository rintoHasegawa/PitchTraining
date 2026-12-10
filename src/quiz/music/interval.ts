// 音程の定義（SPEC_02「音程」・SPEC_03「問題の表現」）

/** 音程の正解のキー．間隔の狭い順に並べる（選択肢の並び順にも使う） */
export const INTERVAL_KEYS = [
  'm2',
  'M2',
  'm3',
  'M3',
  'P4',
  'A4',
  'P5',
  'm6',
  'M6',
  'm7',
  'M7',
  'P8',
] as const
export type IntervalKey = (typeof INTERVAL_KEYS)[number]

export const INTERVAL_SEMITONES: Readonly<Record<IntervalKey, number>> = {
  m2: 1,
  M2: 2,
  m3: 3,
  M3: 4,
  P4: 5,
  A4: 6,
  P5: 7,
  m6: 8,
  M6: 9,
  m7: 10,
  M7: 11,
  P8: 12,
}

export const INTERVAL_NAMES: Readonly<Record<IntervalKey, string>> = {
  m2: '短 2 度',
  M2: '長 2 度',
  m3: '短 3 度',
  M3: '長 3 度',
  P4: '完全 4 度',
  A4: '増 4 度',
  P5: '完全 5 度',
  m6: '短 6 度',
  M6: '長 6 度',
  m7: '短 7 度',
  M7: '長 7 度',
  P8: '完全 8 度',
}

export function isIntervalKey(value: unknown): value is IntervalKey {
  return INTERVAL_KEYS.some((key) => key === value)
}
