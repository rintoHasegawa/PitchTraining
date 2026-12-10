// 保存されていた値の検証に使う共通の部品（各練習の settings.ts と appSettings.ts から使う）

/** 値が選択肢の一覧（`as const` の配列）のどれかであるかを確かめる */
export function isOneOf<T>(choices: readonly T[], value: unknown): value is T {
  return choices.some((choice) => choice === value)
}

/**
 * 選択肢の一覧に含まれる値だけを，一覧の順に重複なく取り出す．
 * 配列でない・残りが最小数に満たない場合は null（呼び出し元で初期値に戻す）
 */
export function pickValidChoices<T>(
  value: unknown,
  choices: readonly T[],
  minCount: number,
): T[] | null {
  if (!Array.isArray(value)) return null
  const selected: unknown[] = value
  const valid = choices.filter((choice) => selected.some((item) => item === choice))
  return valid.length >= minCount ? valid : null
}

/** オブジェクトの項目を読む．オブジェクトでない値からは undefined を返す */
export function getField(value: unknown, key: string): unknown {
  if (typeof value !== 'object' || value === null) return undefined
  return Reflect.get(value, key)
}
