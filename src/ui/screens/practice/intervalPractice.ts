// 音程の練習を練習画面に渡す形にする（SPEC_02「音程」）

import { INTERVAL_KEYS, INTERVAL_NAMES } from '../../../quiz/music/interval.ts'
import type { IntervalKey } from '../../../quiz/music/interval.ts'
import type { Random } from '../../../quiz/music/random.ts'
import { buildIntervalNotes, generateIntervalQuestion } from '../../../quiz/interval/generate.ts'
import type { IntervalQuestion } from '../../../quiz/interval/generate.ts'
import { judgeIntervalAnswer } from '../../../quiz/interval/judge.ts'
import type { IntervalSettings } from '../../../quiz/interval/settings.ts'
import type { PracticeDefinition } from './practiceDefinition.ts'

export function createIntervalPractice(
  settings: IntervalSettings,
  random: Random,
): PracticeDefinition<IntervalQuestion, IntervalKey> {
  return {
    // SPEC_01「選択肢の並べ方」: 有効にした音程だけを，間隔の狭い順に固定で並べる
    options: INTERVAL_KEYS.filter((key) => settings.intervals.includes(key)),
    optionLabel: (key) => INTERVAL_NAMES[key],
    generate: (previous) => generateIntervalQuestion(settings, random, previous),
    judge: judgeIntervalAnswer,
    // SPEC_02「音程」: 問題と同じ 1 音目・同じ鳴らし方で，タップした音程を鳴らす
    optionNotes: (question, key) =>
      buildIntervalNotes(question.detail.firstMidi, key, question.detail.direction),
  }
}
