// 版数の表示（SPEC_01「アプリの設定画面」: 更新が反映されたかの確認用）

/** ビルドした日時（ISO 8601）を端末の時刻で「2026-12-10 09:30」の形にする */
export function formatBuildTime(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) {
    return iso
  }
  const pad = (n: number) => String(n).padStart(2, '0')
  return (
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ` +
    `${pad(date.getHours())}:${pad(date.getMinutes())}`
  )
}

/** 設定画面に出す版数（例: 「2026-12-10 09:30（e8d4b83）」） */
export function formatVersion(buildTimeIso: string, commitHash: string): string {
  return `${formatBuildTime(buildTimeIso)}（${commitHash}）`
}
