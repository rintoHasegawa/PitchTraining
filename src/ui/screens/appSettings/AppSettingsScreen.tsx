import { useState } from 'react'

import type { AppSettings } from '../../../quiz/appSettings.ts'
import type { NoteNotation } from '../../../quiz/music/note.ts'
import { ErrorNotice } from '../../components/ErrorNotice.tsx'

import { formatVersion } from './buildInfo.ts'

import styles from './AppSettingsScreen.module.css'

const NOTATION_OPTIONS: readonly { readonly value: NoteNotation; readonly label: string }[] = [
  { value: 'solfege', label: 'ドレミ' },
  { value: 'letter', label: 'CDE' },
]

const AUTO_ADVANCE_OPTIONS: readonly { readonly value: boolean; readonly label: string }[] = [
  { value: true, label: 'オン' },
  { value: false, label: 'オフ' },
]

type DeleteStatus = 'idle' | 'confirming' | 'deleting' | 'deleted' | 'failed'

type AppSettingsScreenProps = {
  readonly settings: AppSettings
  /** 直前の設定の保存に失敗したか */
  readonly hasSaveError?: boolean
  /** 変更後の設定を渡す（保存は呼び出し側が行う） */
  readonly onChange: (next: AppSettings) => void
  readonly onDeleteAllRecords: () => Promise<void>
  readonly onBack: () => void
}

export function AppSettingsScreen({
  settings,
  hasSaveError = false,
  onChange,
  onDeleteAllRecords,
  onBack,
}: AppSettingsScreenProps) {
  const [deleteStatus, setDeleteStatus] = useState<DeleteStatus>('idle')

  function handleConfirmDelete() {
    setDeleteStatus('deleting')
    onDeleteAllRecords().then(
      () => setDeleteStatus('deleted'),
      (error: unknown) => {
        console.error('成績を削除できませんでした', error)
        setDeleteStatus('failed')
      },
    )
  }

  return (
    <main className={styles.screen}>
      <header className={styles.header}>
        <button type="button" className={styles.backButton} onClick={onBack}>
          戻る
        </button>
        <h1 className={styles.title}>アプリの設定</h1>
      </header>

      {hasSaveError && (
        <ErrorNotice
          message="設定を保存できませんでした"
          hint="変更はアプリを閉じるまでの練習には反映されます．残すには，アプリを再読み込みしてもう一度変更してください"
        />
      )}

      <section className={styles.section}>
        <h2 className={styles.sectionTitle} id="app-settings-notation">
          音名の表記
        </h2>
        <div className={styles.options} role="group" aria-labelledby="app-settings-notation">
          {NOTATION_OPTIONS.map(({ value, label }) => (
            <button
              key={value}
              type="button"
              className={styles.option}
              aria-pressed={settings.notation === value}
              onClick={() => onChange({ ...settings, notation: value })}
            >
              {label}
            </button>
          ))}
        </div>
      </section>

      <section className={styles.section}>
        <h2 className={styles.sectionTitle} id="app-settings-auto-advance">
          正解時に自動で次へ
        </h2>
        <div className={styles.options} role="group" aria-labelledby="app-settings-auto-advance">
          {AUTO_ADVANCE_OPTIONS.map(({ value, label }) => (
            <button
              key={label}
              type="button"
              className={styles.option}
              aria-pressed={settings.autoAdvance === value}
              onClick={() => onChange({ ...settings, autoAdvance: value })}
            >
              {label}
            </button>
          ))}
        </div>
      </section>

      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>記録の削除</h2>
        {deleteStatus === 'confirming' || deleteStatus === 'deleting' ? (
          // SPEC_01「アプリの設定画面」: 確認を挟む．window.confirm はホーム画面から起動したときの見た目が
          // 端末任せになるため，画面の中に確認を出す
          <div className={styles.confirm} role="alertdialog" aria-labelledby="app-settings-confirm">
            <p className={styles.confirmMessage} id="app-settings-confirm">
              すべての成績を削除しますか？
            </p>
            <div className={styles.confirmButtons}>
              <button
                type="button"
                className={styles.cancelButton}
                disabled={deleteStatus === 'deleting'}
                onClick={() => setDeleteStatus('idle')}
              >
                やめる
              </button>
              <button
                type="button"
                className={styles.dangerButton}
                disabled={deleteStatus === 'deleting'}
                onClick={handleConfirmDelete}
              >
                削除する
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            className={styles.dangerButton}
            onClick={() => setDeleteStatus('confirming')}
          >
            すべての成績を削除
          </button>
        )}
        {deleteStatus === 'deleted' && (
          <p className={styles.notice} role="status">
            すべての成績を削除しました
          </p>
        )}
        {deleteStatus === 'failed' && (
          <p className={styles.error} role="alert">
            成績を削除できませんでした．もう一度お試しください
          </p>
        )}
      </section>

      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>版数</h2>
        <p className={styles.version}>{formatVersion(__BUILD_TIME__, __COMMIT_HASH__)}</p>
      </section>
    </main>
  )
}
