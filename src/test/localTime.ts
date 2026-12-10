// テストで使う日時を作る（複数のテストファイルで共有する）
// 出題層のテストからも使うため，何も import しない（React・Dexie・DOM・他の層を持ち込まない）

/**
 * 端末の現地時刻で日時（ミリ秒）を組み立てる（どのタイムゾーンで実行しても同じ意味になる）．
 * month は 1〜12 で渡す
 */
export function local(
  year: number,
  month: number,
  day: number,
  hour = 0,
  minute = 0,
  ms = 0,
): number {
  return new Date(year, month - 1, day, hour, minute, 0, ms).getTime()
}
