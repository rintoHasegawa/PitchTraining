// メロディの聴き取りの設定（SPEC_02「メロディの聴き取り」の「設定項目」・SPEC_03「設定」）

/** 音の数（SPEC_02: 3〜8） */
export const MELODY_LENGTHS = [3, 4, 5, 6, 7, 8] as const
export type MelodyLength = (typeof MELODY_LENGTHS)[number]

/** 跳躍の上限: 3 度まで／5 度まで／オクターブまで */
export const MELODY_LEAP_LIMITS = ['third', 'fifth', 'octave'] as const
export type MelodyLeapLimit = (typeof MELODY_LEAP_LIMITS)[number]

export const MELODY_LEAP_LIMIT_NAMES: Readonly<Record<MelodyLeapLimit, string>> = {
  third: '3 度まで',
  fifth: '5 度まで',
  octave: 'オクターブまで',
}

/** 速さ: ゆっくり（1 音 1.0 秒）／ふつう（0.6 秒）／はやい（0.4 秒） */
export const MELODY_TEMPOS = ['slow', 'normal', 'fast'] as const
export type MelodyTempo = (typeof MELODY_TEMPOS)[number]

export const MELODY_TEMPO_NAMES: Readonly<Record<MelodyTempo, string>> = {
  slow: 'ゆっくり',
  normal: 'ふつう',
  fast: 'はやい',
}

export type MelodySettings = {
  readonly length: MelodyLength
  readonly leapLimit: MelodyLeapLimit
  readonly tempo: MelodyTempo
  /** 最初の音を表示する（1 音目を入力済みとして扱う） */
  readonly isFirstNoteShown: boolean
}

export const DEFAULT_MELODY_SETTINGS: MelodySettings = {
  length: 3,
  leapLimit: 'third',
  tempo: 'normal',
  isFirstNoteShown: true,
}

function isMelodyLength(value: unknown): value is MelodyLength {
  return MELODY_LENGTHS.some((length) => length === value)
}

function isMelodyLeapLimit(value: unknown): value is MelodyLeapLimit {
  return MELODY_LEAP_LIMITS.some((leapLimit) => leapLimit === value)
}

function isMelodyTempo(value: unknown): value is MelodyTempo {
  return MELODY_TEMPOS.some((tempo) => tempo === value)
}

function getField(value: unknown, key: string): unknown {
  if (typeof value !== 'object' || value === null) return undefined
  return Reflect.get(value, key)
}

/**
 * 保存されていた値を検証して設定にする．
 * 不正な項目（選択肢に無い値等）は，その項目だけ初期値に戻す（SPEC_03「設定」）
 */
export function validateMelodySettings(value: unknown): MelodySettings {
  const length = getField(value, 'length')
  const leapLimit = getField(value, 'leapLimit')
  const tempo = getField(value, 'tempo')
  const isFirstNoteShown = getField(value, 'isFirstNoteShown')
  return {
    length: isMelodyLength(length) ? length : DEFAULT_MELODY_SETTINGS.length,
    leapLimit: isMelodyLeapLimit(leapLimit) ? leapLimit : DEFAULT_MELODY_SETTINGS.leapLimit,
    tempo: isMelodyTempo(tempo) ? tempo : DEFAULT_MELODY_SETTINGS.tempo,
    isFirstNoteShown:
      typeof isFirstNoteShown === 'boolean'
        ? isFirstNoteShown
        : DEFAULT_MELODY_SETTINGS.isFirstNoteShown,
  }
}
