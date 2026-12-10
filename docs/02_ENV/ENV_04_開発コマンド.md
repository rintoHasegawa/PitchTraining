# 開発コマンド (Development Commands)

日常の開発で使うコマンドの一覧．すべてリポジトリのルートで実行する．定義の正は `package.json` の `scripts`．

## 起動 (Run)

| コマンド | 内容 |
| --- | --- |
| `npm run dev` | 開発サーバーを起動する（`http://localhost:5173/`．保存すると自動で再読み込みされる） |
| `npm run build` | 型チェックのうえ本番用にビルドする（出力先: `dist/`） |
| `npm run preview` | ビルド結果を配信する（`http://localhost:4173/`．Service Worker を含む本番相当の確認用） |

- GitHub Pages と同じパスで確認する場合は `BASE_PATH=/PitchTraining/ npm run build` の後に `npm run preview` を実行し，`http://localhost:4173/PitchTraining/` を開く

## テスト (Test)

| コマンド | 内容 |
| --- | --- |
| `npm run test` | 全テストを 1 回実行する |
| `npm run test:quiet` | 全テストを実行し，失敗したテストと集計だけを表示する（エージェント向け） |
| `npm run test -- src/App.test.tsx` | 特定のファイルだけを実行する |
| `npm run test -- -t "テスト名の一部"` | 名前が一致するテストだけを実行する |
| `npm run test:watch` | 変更を監視して再実行する（対話用．エージェントは使わない） |

- テストファイルは `src/**/*.test.ts`・`src/**/*.test.tsx` に置く

## ミューテーションテスト (Mutation Testing)

コードをわざと壊した版（ミュータント）を作り，テストがそれを検出できるかを調べる（Stryker）．テストの抜けを探すための計測用で，時間がかかるため `npm run check` と CI には含めない．対象は出題層（`src/quiz/`）だけ．

| コマンド | 内容 |
| --- | --- |
| `npm run test:mutation` | 出題層の全ファイルを対象に実行する |
| `npm run test:mutation -- --mutate "src/quiz/melody/generate.ts"` | 特定のファイルだけを対象に実行する |

- 結果は端末の表（ファイルごとのスコアと，生き残ったミュータントの一覧）と `reports/mutation/mutation.html` に出力される
- 設定は `stryker.config.mjs`．テストの実行には専用の Vitest 設定（`vitest.stryker.config.mjs`）を使う
- 実行中は作業用の複製を `.stryker-tmp/` に作る（正常に終了すれば削除される．異常終了で残った場合は削除してよい．`reports/` とともに `.gitignore` の対象）

## 動作確認 (Verify)

ヘッドレスブラウザ（WebKit・Chromium）でアプリを操作して確認する．Claude の `/verify` と `/implement` の Phase 1b が使う．仕様は `.claude/verify-profile.md` を参照する．

| コマンド | 内容 |
| --- | --- |
| `npm run verify -- .verify/smoke/scenario.mjs` | シナリオを両方のブラウザで実行する（ビルドと配信はランナーが行う） |
| `npm run verify -- .verify/smoke/scenario.mjs --browser=webkit` | 片方のブラウザだけで実行する |

- 結果は `.verify/<概要>/run-<日時>/` に出力される（`result.json`・スクリーンショット・`console.log`）

## 品質チェック (Quality Checks)

| コマンド | 内容 |
| --- | --- |
| `npm run check` | 型チェック・lint・整形チェック・テストをまとめて実行する（コミット前に実行する．CI はこれに加えて `npm run build` も実行する） |
| `npm run typecheck` | 型チェックだけを実行する |
| `npm run lint` | lint（oxlint）だけを実行する |
| `npm run format` | Prettier で整形する（ファイルを書き換える） |
| `npm run format:check` | 整形されているかだけを確認する |

## アイコン (Icons)

| コマンド | 内容 |
| --- | --- |
| `node scripts/generateIcons.mjs` | `public/favicon.svg` から iPhone・PWA 用のアイコン（PNG）を作り直す（図柄を変えたときだけ実行する．Playwright の Chromium を使う） |

## 依存パッケージ (Dependencies)

| コマンド | 内容 |
| --- | --- |
| `npm ci` | `package-lock.json` のとおりにインストールする（環境構築時） |
| `npm install <パッケージ名>` | 実行時に必要なパッケージを追加する |
| `npm install -D <パッケージ名>` | 開発時だけ必要なパッケージを追加する |
