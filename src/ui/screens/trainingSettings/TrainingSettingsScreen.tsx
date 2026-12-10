import type { ReactNode } from 'react'

import { validateChordSettings } from '../../../quiz/chord/settings.ts'
import { validateIntervalSettings } from '../../../quiz/interval/settings.ts'
import { validateMelodySettings } from '../../../quiz/melody/settings.ts'
import type { NoteNotation } from '../../../quiz/music/note.ts'
import { validateNoteSettings } from '../../../quiz/note/settings.ts'
import { TRAINING_NAMES } from '../../../quiz/record.ts'
import type { Training } from '../../../quiz/record.ts'
import { trainingSettingKey } from '../../../storage/settings.ts'
import type { SettingKey } from '../../../storage/settings.ts'
import { ErrorNotice } from '../../components/ErrorNotice.tsx'
import { ScreenHeader } from '../../components/ScreenHeader.tsx'
import { useStoredSetting } from '../../hooks/useStoredSetting.ts'
import { ChordSettingsForm } from './ChordSettingsForm.tsx'
import { IntervalSettingsForm } from './IntervalSettingsForm.tsx'
import { MelodySettingsForm } from './MelodySettingsForm.tsx'
import { NoteSettingsForm } from './NoteSettingsForm.tsx'

import styles from './TrainingSettingsScreen.module.css'

type SettingsEditorProps<T> = {
  readonly settingKey: SettingKey
  /** 保存された値の検証（不正な項目は初期値に戻す）．undefined を渡すと初期値を返すこと */
  readonly validate: (value: unknown) => T
  readonly renderForm: (settings: T, onChange: (next: T) => void) => ReactNode
}

/** 設定の読み込み・即時保存・「初期設定に戻す」を，練習の種類を問わずに受け持つ */
function SettingsEditor<T>({ settingKey, validate, renderForm }: SettingsEditorProps<T>) {
  const setting = useStoredSetting(settingKey, validate)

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
          settingKey={trainingSettingKey('interval')}
          validate={validateIntervalSettings}
          renderForm={(settings, onChange) => (
            <IntervalSettingsForm settings={settings} onChange={onChange} />
          )}
        />
      )
    case 'note':
      return (
        <SettingsEditor
          settingKey={trainingSettingKey('note')}
          validate={validateNoteSettings}
          renderForm={(settings, onChange) => (
            <NoteSettingsForm settings={settings} onChange={onChange} notation={notation} />
          )}
        />
      )
    case 'chord':
      return (
        <SettingsEditor
          settingKey={trainingSettingKey('chord')}
          validate={validateChordSettings}
          renderForm={(settings, onChange) => (
            <ChordSettingsForm settings={settings} onChange={onChange} />
          )}
        />
      )
    case 'melody':
      return (
        <SettingsEditor
          settingKey={trainingSettingKey('melody')}
          validate={validateMelodySettings}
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
