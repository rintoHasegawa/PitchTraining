// 鳴った音からドレミの音名を求める（単音の練習を操作する画面のテストで共有する）
// 本番の音名の対応表（quiz/music/note.ts）を使うと検証にならないため，テスト側で独立して持つ

// 白鍵の 7 音（単音の初期設定の選択肢）のドレミ表記．C からの半音数で引く
const SOLFEGE_BY_SEMITONE: Readonly<Record<number, string>> = {
  0: 'ド',
  2: 'レ',
  4: 'ミ',
  5: 'ファ',
  7: 'ソ',
  9: 'ラ',
  11: 'シ',
}
const WHITE_KEY_NAMES = ['ド', 'レ', 'ミ', 'ファ', 'ソ', 'ラ', 'シ']

/** 問題として鳴った音（最後に鳴った音）の音名．白鍵の音だけを扱う */
export function playedNoteName(notes: readonly { readonly midi: number }[] | undefined): string {
  const midi = notes?.at(-1)?.midi
  if (midi === undefined) throw new Error('音が鳴っていません')
  const name = SOLFEGE_BY_SEMITONE[midi % 12]
  if (name === undefined) throw new Error(`白鍵以外の音です: ${midi}`)
  return name
}

/** 正解とは別の音名（誤答として押す選択肢）．正解がドならレ，それ以外ならドを返す */
export function wrongNameFor(correctName: string): string {
  const wrong = WHITE_KEY_NAMES.find((name) => name !== correctName)
  if (wrong === undefined) throw new Error('誤答の候補がありません')
  return wrong
}
