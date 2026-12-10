// 正答率を画面に出す形にする．ホーム・結果・成績の各画面で使う

/** 正答率を「80%」の形にする．率が出せないとき（回答が無い・少ない）は「—」 */
export function formatRate(rate: number | null): string {
  return rate === null ? '—' : `${Math.round(rate * 100)}%`
}
