import type { ReactNode } from 'react'

import type { NoteNotation } from '../../../quiz/music/note.ts'
import { TRAINING_NAMES } from '../../../quiz/record.ts'
import type { Training } from '../../../quiz/record.ts'
import { ErrorNotice } from '../../components/ErrorNotice.tsx'
import { ScreenHeader } from '../../components/ScreenHeader.tsx'
import { useStoredTrainingSetting } from '../../hooks/useStoredSetting.ts'
import type { TrainingSettings } from '../../hooks/useStoredSetting.ts'
import { ChordSettingsForm } from './ChordSettingsForm.tsx'
import { IntervalSettingsForm } from './IntervalSettingsForm.tsx'
import { MelodySettingsForm } from './MelodySettingsForm.tsx'
import { NoteSettingsForm } from './NoteSettingsForm.tsx'

import styles from './TrainingSettingsScreen.module.css'

type SettingsEditorProps<K extends Training> = {
  readonly training: K
  readonly renderForm: (
    settings: TrainingSettings[K],
    onChange: (next: TrainingSettings[K]) => void,
  ) => ReactNode
}

/** 設定の読み込み・即時保存・「初期設定に戻す」を，練習の種類を問わずに受け持つ */
function SettingsEditor<K extends Training>({ training, renderForm }: SettingsEditorProps<K>) {
  const setting = useStoredTrainingSetting(training)

  if (setting.value === null) {
    return <p className={styles.message}>読み込み中…</p>
  }
  return (
    <>
      {setting.hasSaveError && (
        <ErrorNotice
          message="設定を保存できませんでした"
          hint="変更はアプリを閉じるまでの練習には反映されます．残すには，アプリを再読み込みしてもう一度変更してください"
        />
      )}
      {renderForm(setting.value, setting.change)}
      <button type="button" className={styles.resetButton} onClick={setting.reset}>
        初期設定に戻す
      </button>
    </>
  )
}

/** 練習の種類ごとの設定の中身 */
function renderEditor(training: Training, notation: NoteNotation): ReactNode {
  switch (training) {
    case 'interval':
      return (
        <SettingsEditor
          training="interval"
          renderForm={(settings, onChange) => (
            <IntervalSettingsForm settings={settings} onChange={onChange} />
          )}
        />
      )
    case 'note':
      return (
        <SettingsEditor
          training="note"
          renderForm={(settings, onChange) => (
            <NoteSettingsForm settings={settings} onChange={onChange} notation={notation} />
          )}
        />
      )
    case 'chord':
      return (
        <SettingsEditor
          training="chord"
          renderForm={(settings, onChange) => (
            <ChordSettingsForm settings={settings} onChange={onChange} />
          )}
        />
      )
    case 'melody':
      return (
        <SettingsEditor
          training="melody"
          renderForm={(settings, onChange) => (
            <MelodySettingsForm settings={settings} onChange={onChange} />
          )}
        />
      )
  }
}

type TrainingSettingsScreenProps = {
  readonly training: Training
  /** 音名の表記（アプリの設定．単音の「出題する音」の表示に使う） */
  readonly notation: NoteNotation
  readonly onBack: () => void
}

/** 練習の設定画面（SPEC_01「練習の設定画面」）．変更はその場で保存する */
export function TrainingSettingsScreen({
  training,
  notation,
  onBack,
}: TrainingSettingsScreenProps) {
  return (
    <main className={styles.screen}>
      <ScreenHeader title={`${TRAINING_NAMES[training]}の設定`} onBack={onBack} />
      {renderEditor(training, notation)}
    </main>
  )
}
