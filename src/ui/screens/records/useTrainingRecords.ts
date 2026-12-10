import { useEffect, useState } from 'react'

import { validateAppSettings } from '../../../quiz/appSettings.ts'
import type { NoteNotation } from '../../../quiz/music/note.ts'
import type { AnswerRecord, Training } from '../../../quiz/record.ts'
import { loadAnswers } from '../../../storage/answers.ts'
import { APP_SETTING_KEY } from '../../../storage/settings.ts'
import { loadSettingOrDefault } from '../../hooks/useStoredSetting.ts'

export type TrainingRecords =
  | { readonly status: 'loading' }
  | { readonly status: 'failed' }
  | {
      readonly status: 'loaded'
      readonly records: readonly AnswerRecord[]
      /** 読み込んだ時点の現在時刻（今日・直近 7 日の区切りに使う） */
      readonly now: number
      readonly notation: NoteNotation
    }

type Loaded = { readonly training: Training; readonly result: TrainingRecords }

/** 成績画面用: 選んだ練習の回答記録（全期間）と音名の表記を読み込む */
export function useTrainingRecords(training: Training): TrainingRecords {
  const [loaded, setLoaded] = useState<Loaded | null>(null)

  useEffect(() => {
    let isActive = true
    const now = Date.now()
    Promise.all([
      loadAnswers({ training }),
      loadSettingOrDefault(APP_SETTING_KEY, validateAppSettings),
    ]).then(
      ([records, appSettings]) => {
        if (!isActive) return
        setLoaded({
          training,
          result: { status: 'loaded', records, now, notation: appSettings.notation },
        })
      },
      (error: unknown) => {
        console.error('回答記録を読み込めませんでした', error)
        if (isActive) setLoaded({ training, result: { status: 'failed' } })
      },
    )
    return () => {
      isActive = false
    }
  }, [training])

  // タブを切り替えた直後は，前の練習の結果を出さない
  if (loaded === null || loaded.training !== training) {
    return { status: 'loading' }
  }
  return loaded.result
}
