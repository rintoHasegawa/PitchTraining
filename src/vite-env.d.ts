// vite.config.ts の define で埋め込む値（SPEC_01「アプリの設定画面」の版数）

/** ビルドした日時（ISO 8601．UTC） */
declare const __BUILD_TIME__: string
/** ビルドしたコミットの短縮 ID（取得できなければ 'unknown'） */
declare const __COMMIT_HASH__: string
