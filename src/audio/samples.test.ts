import { describe, expect, test } from 'vitest'

import {
  RELEASE_SEC,
  SAMPLE_MIDIS,
  chooseSample,
  planNotePlayback,
  sampleFileName,
  sampleUrl,
} from './samples.ts'

// 同梱している音源フォルダのファイル一覧（vite の glob で取得する．中身は読み込まない）
const BUNDLED_FILES = Object.keys(import.meta.glob('/public/samples/piano/*')).map((path) =>
  path.replace('/public/samples/piano/', ''),
)

const C2 = 36
const C6 = 84

describe('SAMPLE_MIDIS', () => {
  test('C2〜C6 を短 3 度おき（C・D#・F#・A）に 17 個持つ', () => {
    expect(SAMPLE_MIDIS).toHaveLength(17)
    expect(SAMPLE_MIDIS[0]).toBe(C2)
    expect(SAMPLE_MIDIS[SAMPLE_MIDIS.length - 1]).toBe(C6)
    for (let i = 1; i < SAMPLE_MIDIS.length; i++) {
      expect(SAMPLE_MIDIS[i] - SAMPLE_MIDIS[i - 1]).toBe(3)
    }
  })

  test('音源の音名は C・D#・F#・A だけ', () => {
    for (const midi of SAMPLE_MIDIS) {
      expect([0, 3, 6, 9]).toContain(midi % 12)
    }
  })

  test('すべての音源ファイルが public/samples/piano/ に同梱されている', () => {
    for (const midi of SAMPLE_MIDIS) {
      expect(BUNDLED_FILES).toContain(`${sampleFileName(midi)}.mp3`)
    }
  })

  test('音源の出典・ライセンス表記が同じフォルダにある', () => {
    expect(BUNDLED_FILES).toContain('LICENSE.txt')
  })
})

describe('sampleFileName', () => {
  test('ファイル名は音名で，# は s で表す', () => {
    expect(sampleFileName(60)).toBe('C4')
    expect(sampleFileName(63)).toBe('Ds4')
    expect(sampleFileName(54)).toBe('Fs3')
    expect(sampleFileName(57)).toBe('A3')
  })
})

describe('sampleUrl', () => {
  test('配信の base を前に付けた MP3 の URL になる', () => {
    expect(sampleUrl(63, '/')).toBe('/samples/piano/Ds4.mp3')
    expect(sampleUrl(60, '/PitchTraining/')).toBe('/PitchTraining/samples/piano/C4.mp3')
  })
})

describe('chooseSample', () => {
  test('音源がある高さはその音源をそのままの速度で使う', () => {
    for (const midi of SAMPLE_MIDIS) {
      expect(chooseSample(midi)).toEqual({ sampleMidi: midi, playbackRate: 1 })
    }
  })

  test('C2〜C6 のすべての音で，最も近い音源を使い，ずれは半音 1 つ分以内', () => {
    for (let midi = C2; midi <= C6; midi++) {
      const { sampleMidi } = chooseSample(midi)
      expect(SAMPLE_MIDIS).toContain(sampleMidi)
      expect(Math.abs(midi - sampleMidi)).toBeLessThanOrEqual(1)
      const nearest = Math.min(...SAMPLE_MIDIS.map((s) => Math.abs(s - midi)))
      expect(Math.abs(midi - sampleMidi)).toBe(nearest)
    }
  })

  test('半音上げるときは再生速度を 2^(1/12) 倍にする', () => {
    const choice = chooseSample(61)
    expect(choice.sampleMidi).toBe(60)
    expect(choice.playbackRate).toBeCloseTo(2 ** (1 / 12), 10)
  })

  test('半音下げるときは再生速度を 2^(-1/12) 倍にする', () => {
    const choice = chooseSample(62)
    expect(choice.sampleMidi).toBe(63)
    expect(choice.playbackRate).toBeCloseTo(2 ** (-1 / 12), 10)
  })

  test('A4 = 440 Hz の音源から作る高さが平均律になる', () => {
    // A4 の音源から作る A#4 は 440 × 2^(1/12) Hz
    const choice = chooseSample(70)
    expect(choice.sampleMidi).toBe(69)
    expect(440 * choice.playbackRate).toBeCloseTo(466.1638, 3)
  })

  test('整数でない高さは例外になる', () => {
    expect(() => chooseSample(60.5)).toThrow()
    expect(() => chooseSample(Number.NaN)).toThrow()
  })

  test('鳴らせる範囲（C1〜C7）の外は例外になる', () => {
    expect(() => chooseSample(23)).toThrow()
    expect(() => chooseSample(97)).toThrow()
    expect(() => chooseSample(24)).not.toThrow()
    expect(() => chooseSample(96)).not.toThrow()
  })
})

describe('planNotePlayback', () => {
  test('指定した長さの終わりから減衰を始め，減衰の後に止める', () => {
    const plan = planNotePlayback({ midi: 60, startSec: 0, durationSec: 1.0 }, 10)
    expect(plan.releaseTimeSec - plan.startTimeSec).toBeCloseTo(1.0, 10)
    expect(plan.stopTimeSec - plan.releaseTimeSec).toBeCloseTo(RELEASE_SEC, 10)
    expect(RELEASE_SEC).toBeGreaterThan(0)
  })

  test('鳴らし始めは現在時刻より後で，音どうしの間隔は開始時刻の差のとおり', () => {
    const now = 5
    const first = planNotePlayback({ midi: 60, startSec: 0, durationSec: 1.0 }, now)
    const second = planNotePlayback({ midi: 67, startSec: 1.0, durationSec: 1.0 }, now)
    expect(first.startTimeSec).toBeGreaterThanOrEqual(now)
    expect(second.startTimeSec - first.startTimeSec).toBeCloseTo(1.0, 10)
  })

  test('鳴らす高さに合った音源と再生速度を使う', () => {
    const plan = planNotePlayback({ midi: 61, startSec: 0, durationSec: 1.5 }, 0)
    expect(plan.sampleMidi).toBe(60)
    expect(plan.playbackRate).toBeCloseTo(2 ** (1 / 12), 10)
  })

  test('開始時刻が負・長さが 0 以下は例外になる', () => {
    expect(() => planNotePlayback({ midi: 60, startSec: -0.1, durationSec: 1 }, 0)).toThrow()
    expect(() => planNotePlayback({ midi: 60, startSec: 0, durationSec: 0 }, 0)).toThrow()
  })
})
