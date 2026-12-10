/** 0 以上 1 未満の数を返す乱数（`Math.random` と同じ形）．テストでは種を固定したものを渡す */
export type Random = () => number

const UINT32_RANGE = 2 ** 32

/** 種を固定できる乱数を作る（mulberry32）．同じ種からは毎回同じ並びが得られる */
export function createSeededRandom(seed: number): Random {
  if (!Number.isInteger(seed)) {
    throw new Error(`乱数の種は整数で指定してください: ${seed}`)
  }
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / UINT32_RANGE
  }
}

/** min 以上 max 以下の整数を等しい確率で返す */
export function randomInt(random: Random, min: number, max: number): number {
  if (!Number.isInteger(min) || !Number.isInteger(max) || min > max) {
    throw new Error(`乱数の範囲が不正です: ${min}〜${max}`)
  }
  return min + Math.floor(random() * (max - min + 1))
}

/** 配列の要素を等しい確率で 1 つ選ぶ */
export function pickRandom<T>(random: Random, items: readonly T[]): T {
  if (items.length === 0) {
    throw new Error('空の配列からは選べません')
  }
  return items[randomInt(random, 0, items.length - 1)]
}
