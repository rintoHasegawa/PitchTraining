import { describe, expect, test } from 'vitest'

import { totalDurationSec } from './scheduledNote.ts'

describe('totalDurationSec', () => {
  test('音が無ければ 0', () => {
    expect(totalDurationSec([])).toBe(0)
  })

  test('順に鳴らす音は，最後の音の開始 + 長さ', () => {
    expect(
      totalDurationSec([
        { midi: 60, startSec: 0, durationSec: 1 },
        { midi: 67, startSec: 1, durationSec: 1 },
      ]),
    ).toBe(2)
  })

  test('同時に鳴らす音は，一番長く鳴る音で決まる', () => {
    expect(
      totalDurationSec([
        { midi: 60, startSec: 0, durationSec: 1.5 },
        { midi: 64, startSec: 0, durationSec: 2 },
      ]),
    ).toBe(2)
  })

  test('後から始まっても先に終わる音があれば，一番遅く終わる音で決まる', () => {
    expect(
      totalDurationSec([
        { midi: 60, startSec: 0, durationSec: 3 },
        { midi: 64, startSec: 1, durationSec: 0.5 },
      ]),
    ).toBe(3)
  })
})
