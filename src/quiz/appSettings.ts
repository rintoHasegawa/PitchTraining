// アプリの設定（SPEC_01「アプリの設定画面」・SPEC_03「設定」の `app`）

import { NOTE_NOTATIONS } from './music/note.ts'
import type { NoteNotation } from './music/note.ts'

export type AppSettings = {
  /** 音名の表記（ドレミ／CDE） */
  readonly notation: NoteNotation
  /** 正解時に自動で次へ進む */
  readonly autoAdvance: boolean
}

export const DEFAULT_APP_SETTINGS: AppSettings = {
  notation: 'solfege',
  autoAdvance: true,
}

/** 保存から読んだ値を検証する．不正な項目だけ初期値に戻す */
export function validateAppSettings(value: unknown): AppSettings {
  if (typeof value !== 'object' || value === null) {
    return DEFAULT_APP_SETTINGS
  }
  const notation: unknown = Reflect.get(value, 'notation')
  const autoAdvance: unknown = Reflect.get(value, 'autoAdvance')
  return {
    notation: NOTE_NOTATIONS.some((n) => n === notation)
      ? (notation as NoteNotation) // some で NOTE_NOTATIONS の要素であることを確認済み
      : DEFAULT_APP_SETTINGS.notation,
    autoAdvance: typeof autoAdvance === 'boolean' ? autoAdvance : DEFAULT_APP_SETTINGS.autoAdvance,
  }
}
