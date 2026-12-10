// 音程の練習を練習画面に渡す形にする（SPEC_02「音程」）

import { INTERVAL_KEYS, INTERVAL_NAMES } from '../../../quiz/music/interval.ts'
import type { IntervalKey } from '../../../quiz/music/interval.ts'
import { formatPitchClass, midiToPitchClass } from '../../../quiz/music/note.ts'
import type { NoteNotation } from '../../../quiz/music/note.ts'
import type { Random } from '../../../quiz/music/random.ts'
import { buildIntervalNotes, generateIntervalQuestion } from '../../../quiz/interval/generate.ts'
import type { IntervalQuestion } from '../../../quiz/interval/generate.ts'
import { judgeIntervalAnswer } from '../../../quiz/interval/judge.ts'
import type { IntervalSettings } from '../../../quiz/interval/settings.ts'
import type { PracticeDefinition } from './practiceDefinition.ts'

/**
 * 回答後に出す 2 音の音名（SPEC_02「音程」: 鳴った順に．例: 上行「音名: ド → ソ」，同時「音名: ド・ソ」）
 */
export function formatIntervalNoteNames(
  question: IntervalQuestion,
  notation: NoteNotation,
): string {
  const names = question.notes.map((note) =>
    formatPitchClass(midiToPitchClass(note.midi), notation),
  )
  // 同時は低い音から（鳴らす音は低い順に並んでいる），上行・下行は鳴った順を矢印でつなぐ
  const separator = question.detail.direction === 'harmonic' ? '・' : ' → '
  return `音名: ${names.join(separator)}`
}

export function createIntervalPractice(
  settings: IntervalSettings,
  random: Random,
  notation: NoteNotation,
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
    answerNote: settings.showNoteNames
      ? (question) => formatIntervalNoteNames(question, notation)
      : undefined,
  }
}
