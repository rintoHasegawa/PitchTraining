// 問題を続けて作る（練習ごとの出題のテストで共有する）
// 出題層のテストから使うため，型以外を import しない（React・Dexie・DOM・他の層を持ち込まない）
import type { Random } from '../quiz/music/random.ts'

/** 直前の問題を渡しながら count 問続けて作る．generate には練習ごとの問題の生成関数を渡す */
export function generateMany<Settings, Question>(
  generate: (settings: Settings, random: Random, previous: Question | null) => Question,
  settings: Settings,
  random: Random,
  count: number,
): Question[] {
  const questions: Question[] = []
  let previous: Question | null = null
  for (let i = 0; i < count; i++) {
    const question = generate(settings, random, previous)
    questions.push(question)
    previous = question
  }
  return questions
}
