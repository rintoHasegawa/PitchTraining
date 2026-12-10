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

/** 音階: 長音階／短音階（自然短音階）／半音階 */
export const MELODY_SCALES = ['major', 'minor', 'chromatic'] as const
export type MelodyScale = (typeof MELODY_SCALES)[number]

export const MELODY_SCALE_NAMES: Readonly<Record<MelodyScale, string>> = {
  major: '長音階',
  minor: '短音階',
  chromatic: '半音階',
}

/** 調: C のみ／ランダム（12 の主音） */
export const MELODY_KEY_MODES = ['fixed', 'random'] as const
export type MelodyKeyMode = (typeof MELODY_KEY_MODES)[number]

export const MELODY_KEY_MODE_NAMES: Readonly<Record<MelodyKeyMode, string>> = {
  fixed: 'C のみ',
  random: 'ランダム',
}

/** 音域: 1 オクターブ／2 オクターブ */
export const MELODY_RANGES = ['oneOctave', 'twoOctaves'] as const
export type MelodyRange = (typeof MELODY_RANGES)[number]

export const MELODY_RANGE_NAMES: Readonly<Record<MelodyRange, string>> = {
  oneOctave: '1 オクターブ',
  twoOctaves: '2 オクターブ',
}

export type MelodySettings = {
  readonly length: MelodyLength
  readonly leapLimit: MelodyLeapLimit
  readonly tempo: MelodyTempo
  /** 最初の音を表示する（1 音目を入力済みとして扱う） */
  readonly isFirstNoteShown: boolean
  readonly scale: MelodyScale
  readonly keyMode: MelodyKeyMode
  readonly range: MelodyRange
}

export const DEFAULT_MELODY_SETTINGS: MelodySettings = {
  length: 3,
  leapLimit: 'third',
  tempo: 'normal',
  isFirstNoteShown: true,
  scale: 'major',
  keyMode: 'fixed',
  range: 'oneOctave',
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

function isMelodyScale(value: unknown): value is MelodyScale {
  return MELODY_SCALES.some((scale) => scale === value)
}

function isMelodyKeyMode(value: unknown): value is MelodyKeyMode {
  return MELODY_KEY_MODES.some((keyMode) => keyMode === value)
}

function isMelodyRange(value: unknown): value is MelodyRange {
  return MELODY_RANGES.some((range) => range === value)
}

function getField(value: unknown, key: string): unknown {
  if (typeof value !== 'object' || value === null) return undefined
  return Reflect.get(value, key)
}

/**
 * 保存されていた値を検証して設定にする．
 * 不正な項目（選択肢に無い値等）・保存されていない項目は，その項目だけ初期値に戻す（SPEC_03「設定」）
 */
export function validateMelodySettings(value: unknown): MelodySettings {
  const length = getField(value, 'length')
  const leapLimit = getField(value, 'leapLimit')
  const tempo = getField(value, 'tempo')
  const isFirstNoteShown = getField(value, 'isFirstNoteShown')
  const scale = getField(value, 'scale')
  const keyMode = getField(value, 'keyMode')
  const range = getField(value, 'range')
  return {
    length: isMelodyLength(length) ? length : DEFAULT_MELODY_SETTINGS.length,
    leapLimit: isMelodyLeapLimit(leapLimit) ? leapLimit : DEFAULT_MELODY_SETTINGS.leapLimit,
    tempo: isMelodyTempo(tempo) ? tempo : DEFAULT_MELODY_SETTINGS.tempo,
    isFirstNoteShown:
      typeof isFirstNoteShown === 'boolean'
        ? isFirstNoteShown
        : DEFAULT_MELODY_SETTINGS.isFirstNoteShown,
    scale: isMelodyScale(scale) ? scale : DEFAULT_MELODY_SETTINGS.scale,
    keyMode: isMelodyKeyMode(keyMode) ? keyMode : DEFAULT_MELODY_SETTINGS.keyMode,
    range: isMelodyRange(range) ? range : DEFAULT_MELODY_SETTINGS.range,
  }
}
