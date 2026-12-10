import { describe, expect, test } from 'vitest'
import { createSeededRandom, pickRandom, randomInt } from './random.ts'

describe('createSeededRandom', () => {
  test('同じ種からは同じ並びが得られる', () => {
    const a = createSeededRandom(42)
    const b = createSeededRandom(42)
    const seqA = Array.from({ length: 20 }, () => a())
    const seqB = Array.from({ length: 20 }, () => b())
    expect(seqA).toEqual(seqB)
  })

  test('違う種からは違う並びが得られる', () => {
    const a = createSeededRandom(1)
    const b = createSeededRandom(2)
    const seqA = Array.from({ length: 5 }, () => a())
    const seqB = Array.from({ length: 5 }, () => b())
    expect(seqA).not.toEqual(seqB)
  })

  test('0 以上 1 未満の数を返す', () => {
    const random = createSeededRandom(123)
    for (let i = 0; i < 10000; i++) {
      const value = random()
      expect(value).toBeGreaterThanOrEqual(0)
      expect(value).toBeLessThan(1)
    }
  })

  test('整数でない種は例外になる', () => {
    expect(() => createSeededRandom(1.5)).toThrow()
    expect(() => createSeededRandom(Number.NaN)).toThrow()
  })
})

describe('randomInt', () => {
  test('min 以上 max 以下の整数だけを返し，端の値も出る', () => {
    const random = createSeededRandom(7)
    const seen = new Set<number>()
    for (let i = 0; i < 2000; i++) {
      const value = randomInt(random, 3, 8)
      expect(Number.isInteger(value)).toBe(true)
      expect(value).toBeGreaterThanOrEqual(3)
      expect(value).toBeLessThanOrEqual(8)
      seen.add(value)
    }
    expect([...seen].sort((a, b) => a - b)).toEqual([3, 4, 5, 6, 7, 8])
  })

  test('min と max が同じなら常にその値を返す', () => {
    const random = createSeededRandom(1)
    for (let i = 0; i < 10; i++) {
      expect(randomInt(random, 5, 5)).toBe(5)
    }
  })

  test('乱数が 1 に限りなく近くても max を超えない', () => {
    expect(randomInt(() => 0.999999999, 0, 9)).toBe(9)
    expect(randomInt(() => 0, 0, 9)).toBe(0)
  })

  test('min が max より大きい・整数でない範囲は例外になる', () => {
    const random = createSeededRandom(1)
    expect(() => randomInt(random, 5, 4)).toThrow()
    expect(() => randomInt(random, 0.5, 4)).toThrow()
  })

  test('各値がほぼ等しい確率で出る', () => {
    const random = createSeededRandom(2024)
    const counts = [0, 0, 0, 0]
    const total = 40000
    for (let i = 0; i < total; i++) {
      counts[randomInt(random, 0, 3)]++
    }
    for (const count of counts) {
      expect(count / total).toBeGreaterThan(0.23)
      expect(count / total).toBeLessThan(0.27)
    }
  })
})

describe('pickRandom', () => {
  test('配列の要素のどれかを返し，すべての要素が選ばれうる', () => {
    const random = createSeededRandom(99)
    const items = ['a', 'b', 'c'] as const
    const seen = new Set<string>()
    for (let i = 0; i < 300; i++) {
      const picked = pickRandom(random, items)
      expect(items).toContain(picked)
      seen.add(picked)
    }
    expect(seen.size).toBe(3)
  })

  test('要素が 1 つならそれを返す', () => {
    expect(pickRandom(createSeededRandom(1), [10])).toBe(10)
  })

  test('空の配列は例外になる', () => {
    expect(() => pickRandom(createSeededRandom(1), [])).toThrow()
  })
})
