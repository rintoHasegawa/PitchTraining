import { ErrorNotice } from './ErrorNotice.tsx'

/** 設定を保存できなかったときの知らせ（error-handling「画面での扱い」．変更はその回の練習には反映される） */
export function SettingsSaveErrorNotice() {
  return (
    <ErrorNotice
      message="設定を保存できませんでした"
      hint="変更はアプリを閉じるまでの練習には反映されます．残すには，アプリを再読み込みしてもう一度変更してください"
    />
  )
}
