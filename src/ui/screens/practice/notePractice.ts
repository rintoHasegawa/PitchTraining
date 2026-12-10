// 単音の音名当てを練習画面に渡す形にする（SPEC_02「単音の音名当て」）

import { PITCH_CLASSES, formatPitchClass } from '../../../quiz/music/note.ts'
import type { NoteNotation, PitchClass } from '../../../quiz/music/note.ts'
import type { Random } from '../../../quiz/music/random.ts'
import { buildNoteComparisonNotes, generateNoteQuestion } from '../../../quiz/note/generate.ts'
import type { NoteQuestion } from '../../../quiz/note/generate.ts'
import { judgeNoteAnswer } from '../../../quiz/note/judge.ts'
import type { NoteSettings } from '../../../quiz/note/settings.ts'
import type { PracticeDefinition } from './practiceDefinition.ts'

export function createNotePractice(
  settings: NoteSettings,
  random: Random,
  notation: NoteNotation,
): PracticeDefinition<NoteQuestion, PitchClass> {
  return {
    // SPEC_02「単音の音名当て」: 有効な音名を低い順に並べる
    options: PITCH_CLASSES.filter((pitchClass) => settings.pitchClasses.includes(pitchClass)),
    optionLabel: (pitchClass) => formatPitchClass(pitchClass, notation),
    generate: (previous) => generateNoteQuestion(settings, random, previous),
    judge: judgeNoteAnswer,
    // SPEC_02「単音の音名当て」: 問題と同じオクターブでタップした音名の音を鳴らす
    optionNotes: buildNoteComparisonNotes,
  }
}
