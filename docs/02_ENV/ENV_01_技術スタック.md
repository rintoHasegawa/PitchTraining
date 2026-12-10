# 技術スタック (Tech Stack)

要件（[PLAN_01_要件定義書](../03_PLAN/PLAN_01_要件定義書.md)）に基づく技術選定．サーバーを持たない静的な web アプリ（PWA）として構成する．

## 全体構成 (Overview)

```text
開発（Windows + WSL2 + Dev Container）
  └─ push ─→ GitHub ─→ GitHub Actions（lint・テスト・ビルド）
                          └─ デプロイ ─→ GitHub Pages（HTTPS で配信）
                                            └─ iPhone の Safari で開き，ホーム画面に追加
```

- アプリの処理（出題・音の再生・記録）はすべて iPhone 上で動く．サーバー側の処理・データベースは無い
- 一度開いた後は Service Worker のキャッシュで動くため，電波が無くても使える

## 採用技術 (Stack)

| 分類 | 採用 | 選定理由 |
| --- | --- | --- |
| 言語 | TypeScript | 音名・音程・和音といった音楽のデータを型で表現でき，取り違えをコンパイル時に防げる |
| ビルド | Vite | 設定が少なく，開発サーバーが速い．PWA 化のプラグインが揃っている |
| UI | React | 利用例・情報量が最も多く，画面数の少ないアプリには十分．エージェントによる実装・テストの精度も安定する |
| PWA | vite-plugin-pwa（Workbox） | Service Worker とマニフェストの生成を自動化でき，オフライン対応を手書きせずに済む |
| 音の再生 | Web Audio API ＋ ピアノのサンプル音源 | ブラウザ標準で追加費用が無い．音源はアプリに同梱し，オフラインでも鳴らせる |
| データ保存 | IndexedDB（Dexie） | 回答ごとの記録を端末内に蓄積し，練習別・問題別に集計できる．設定値も同じ場所に保存する |
| スタイル | CSS Modules | 追加の依存が無く，コンポーネントごとにスタイルを閉じ込められる |
| 単体テスト | Vitest ＋ React Testing Library | Vite と設定を共有でき，出題ロジック・集計ロジックを高速に検証できる |
| ミューテーションテスト | Stryker（Vitest ランナー） | テストがコードの誤りを検出できるかを計測し，テストの抜けを見つける．出題層だけを対象に手動で実行する（CI には含めない） |
| 動作確認 | Playwright（WebKit・Chromium） | Claude がヘッドレスブラウザでアプリを操作し，人間の確認範囲を減らす．WebKit は iPhone の Safari と同系統のエンジン |
| lint・整形 | oxlint ＋ Prettier | oxlint は Vite の公式テンプレートが標準で採用しており，設定が少なく高速 |
| パッケージ管理 | npm | Node.js に付属し，追加の導入が要らない |
| 実行環境（開発） | Node.js 24 | `.nvmrc` と Dev Container で固定する |

※ 各ライブラリのバージョンは環境構築（プロジェクト初期化）の時点の最新安定版を採用し，`package.json` と `package-lock.json` を正とする．立ち上げ時点の主なバージョンは TypeScript 7.0，Vite 8.4，React 19.3，vite-plugin-pwa 2.0，Dexie 4.4，Vitest 5.1．

## 音の再生 (Audio)

- 音色はピアノのサンプル音源を使う．電子音（サイン波等）より倍音が自然で，実際の楽器に近い条件で練習できる
- 音源はライセンス上再配布できるもの（例: Salamander Grand Piano）から数音おきに抜き出し，間の音は再生速度を変えて作る．同梱サイズを数 MB に抑える（同梱する音の範囲と間隔は [SPEC_03_データ設計](../04_SPEC/SPEC_03_データ設計.md) の「音源」）
- 再生処理は Web Audio API を薄く包んだ自前のモジュールにまとめ，画面や出題ロジックから直接 API を呼ばない（iPhone 固有の対処を 1 か所に集めるため）
- iPhone 固有の注意点
  - 音の開始にはユーザーのタップが必要．練習開始のタップで音声を有効化する
  - 消音スイッチが入っていると Web Audio の音が出ないことがある．回避策を入れたうえで実機確認する

## 開発環境 (Development Environment)

| 項目 | 採用 |
| --- | --- |
| ホスト | Windows ＋ WSL2（リポジトリは WSL2 側のファイルシステムに置く） |
| コンテナ | Dev Containers（Docker Desktop または WSL2 上の Docker） |
| エディタ | VS Code ＋ Dev Containers 拡張 |
| コンテナの中身 | Node.js 24，git，gh，Python 3（Claude Code のフック用），Claude Code，Playwright のブラウザ（WebKit・Chromium．動作確認用） |

## 公開・CI (Hosting & CI)

| 項目 | 採用 | 備考 |
| --- | --- | --- |
| リポジトリ | GitHub | |
| CI | GitHub Actions | PR ごとに lint・テスト・ビルドを実行する |
| 公開先 | GitHub Pages | `main` へのマージで自動デプロイする．HTTPS で配信されるため PWA の要件を満たす |
| 依存の更新 | Dependabot | 依存パッケージ（npm）・Dev Container の features・GitHub Actions の更新 PR を毎週自動で作る |

- CI（`.github/workflows/ci.yml`）は PR に加えて `main` への push でも動き，`npm run check`（型チェック・lint・整形チェック・テスト）と `npm run build` を実行する
- Dependabot の更新 PR（version updates．定義は `.github/dependabot.yml`）は，npm では minor・patch の更新を 1 件にまとめ，同時に開く PR を最大 5 件とする．Dev Container の features と GitHub Actions はそれぞれ 1 件にまとめる．コミットメッセージの接頭辞は `[update]`．脆弱性の検出（Dependabot alerts・security updates）はリポジトリ設定で有効にする別の仕組みである（[ENV_03_管理者用環境構築手順](ENV_03_管理者用環境構築手順.md)）
- GitHub Pages を無料プランで使うには，リポジトリを public にする必要がある．private のままにしたい場合は公開先を Cloudflare Pages に変える（無料・private リポジトリ対応．アカウント作成が必要）
- iPhone での確認は，公開先にデプロイしたものを開いて行う（Service Worker は HTTPS が必須で，開発用サーバーに iPhone から直接つなぐ構成は Dev Container では設定が複雑になるため）

## 採用しなかった選択肢 (Alternatives Considered)

| 選択肢 | 見送った理由 |
| --- | --- |
| ネイティブアプリ（Swift，React Native，Flutter） | 無料の署名は 7 日で切れる．ビルドに macOS が必要で Dev Container で完結しない |
| Svelte / Vue | 機能的には十分だが，React より情報量が少ない．このアプリの規模では差が出ない |
| Tone.js | 高機能だが，使うのは単音・和音・短いフレーズの再生だけで，容量に見合わない |
| 電子音のみ（音源ファイル無し） | 同梱物が不要で軽いが，実際の楽器と聞こえ方が離れる |
| localStorage のみ | 回答ごとの記録が増えると集計しにくい．容量の上限も小さい |
