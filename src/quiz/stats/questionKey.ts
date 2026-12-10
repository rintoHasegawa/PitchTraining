// 正解のキーごとの集計（SPEC_03「成績の集計」: 苦手な問題・混同した相手）

import type { AnswerRecord } from '../record.ts'
import { toAccuracy } from './accuracy.ts'

/** 苦手の対象にする最小の回答数．これ未満のキーは正答率を出さない（SPEC_01「成績画面」では「—」と表示） */
export const MIN_ANSWERS_FOR_RATE = 5

/** 正解のキー 1 つ分の集計 */
export type QuestionKeyStats = {
  readonly questionKey: string
  readonly answeredCount: number
  readonly correctCount: number
  /** 0 以上 1 以下．回答数が MIN_ANSWERS_FOR_RATE 未満のときは null */
  readonly rate: number | null
  /** 不正解のときに最も多く回答したキー．不正解が無い・メロディのときは null */
  readonly confusedWith: string | null
}

type Tally = {
  answeredCount: number
  correctCount: number
  /** 回答キーごとの不正解の回数（挿入順を保つ） */
  wrongAnswers: Map<string, number>
}

/** 最も多い回答キー．同数のときは先に現れた（記録の並びで早い）ものを選ぶ */
function pickMostFrequent(counts: ReadonlyMap<string, number>): string | null {
  let best: string | null = null
  let bestCount = 0
  for (const [key, count] of counts) {
    if (count > bestCount) {
      best = key
      bestCount = count
    }
  }
  return best
}

/**
 * 正解のキーごとの回答数・正答率・混同した相手を返す．
 * 並び順は正答率の低い順（苦手な順）．率が null のキーは末尾に置く．
 * 同じ率のキーは回答数の多い順，それも同じなら正解のキーの文字列順
 */
export function calculateQuestionKeyStats(records: readonly AnswerRecord[]): QuestionKeyStats[] {
  const tallies = new Map<string, Tally>()
  for (const record of records) {
    let tally = tallies.get(record.questionKey)
    if (tally === undefined) {
      tally = { answeredCount: 0, correctCount: 0, wrongAnswers: new Map() }
      tallies.set(record.questionKey, tally)
    }
    tally.answeredCount++
    if (record.correct) {
      tally.correctCount++
    } else if (record.training !== 'melody') {
      // SPEC_03「成績の集計」: メロディの回答は音の並びで，取り違えの相手として意味を持たない
      tally.wrongAnswers.set(record.answerKey, (tally.wrongAnswers.get(record.answerKey) ?? 0) + 1)
    }
  }

  const stats: QuestionKeyStats[] = [...tallies].map(([questionKey, tally]) => {
    const accuracy = toAccuracy(tally.answeredCount, tally.correctCount)
    return {
      questionKey,
      answeredCount: accuracy.answeredCount,
      correctCount: accuracy.correctCount,
      rate: accuracy.answeredCount < MIN_ANSWERS_FOR_RATE ? null : accuracy.rate,
      confusedWith: pickMostFrequent(tally.wrongAnswers),
    }
  })
  return stats.sort(compareByWeakness)
}

function compareByWeakness(a: QuestionKeyStats, b: QuestionKeyStats): number {
  if (a.rate !== b.rate) {
    if (a.rate === null) return 1
    if (b.rate === null) return -1
    return a.rate - b.rate
  }
  if (a.answeredCount !== b.answeredCount) {
    return b.answeredCount - a.answeredCount
  }
  if (a.questionKey === b.questionKey) return 0
  return a.questionKey < b.questionKey ? -1 : 1
}

/** 苦手な問題（回答数が MIN_ANSWERS_FOR_RATE 以上のキーだけを，正答率の低い順に） */
export function listWeakQuestionKeys(records: readonly AnswerRecord[]): QuestionKeyStats[] {
  return calculateQuestionKeyStats(records).filter((stats) => stats.rate !== null)
}
