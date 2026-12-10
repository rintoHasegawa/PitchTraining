# 環境構築手順 (Environment Setup)

開発マシンを用意するとき・環境を作り直すときの手順．リポジトリ作成などの初回だけの作業は [ENV_03_管理者用環境構築手順](ENV_03_管理者用環境構築手順.md) を参照する．日常のコマンドは [ENV_04_開発コマンド](ENV_04_開発コマンド.md) にまとめる．

## 前提 (Prerequisites)

| 項目 | 内容 |
| --- | --- |
| ホスト OS | Windows 11 ＋ WSL2（Ubuntu） |
| リポジトリの場所 | WSL2 側のファイルシステム（例: `~/source/PitchTraining`）．`/mnt/c/` 配下には置かない（ファイル監視とインストールが遅くなる） |
| エディタ | VS Code ＋ Dev Containers 拡張（`ms-vscode-remote.remote-containers`） |
| コンテナ実行環境 | Docker Desktop（WSL2 バックエンド） |

## Docker の準備 (Docker Setup)

1. Windows に Docker Desktop をインストールする
2. Docker Desktop の Settings → Resources → WSL integration で，使用する WSL2 ディストリビューションを有効にする
3. WSL2 のターミナルで確認する

   ```bash
   docker --version
   ```

   - 「The command 'docker' could not be found in this WSL 2 distro」と出る場合は，手順 2 が未設定である

## リポジトリの取得 (Clone)

WSL2 のターミナルで実行する．

```bash
mkdir -p ~/source && cd ~/source
git clone https://github.com/rintoHasegawa/PitchTraining.git
cd PitchTraining
```

## Dev Container の起動 (Start Dev Container)

1. WSL2 のターミナルでリポジトリを VS Code で開く

   ```bash
   code .
   ```

2. コマンドパレットから「Dev Containers: Reopen in Container」を実行する
3. 初回はイメージの取得と `npm ci`（依存パッケージのインストール），Playwright のブラウザと OS ライブラリの導入が自動で走る

※ 立ち上げ時にこの手順で起動し，コンテナ内で `npm run check` と `npm run verify -- .verify/smoke/scenario.mjs`（WebKit・Chromium の 6 件）が通ることを確認した（Node.js 24.22.3，npm 11.19.1，Playwright 1.65.2）．詰まった点は無かった．

※ 初回起動時に `.devcontainer/devcontainer-lock.json`（features の版の固定）が自動生成される．コミットに含める．

コンテナには以下が入る（定義は `.devcontainer/devcontainer.json`）．

| ツール | 用途 |
| --- | --- |
| Node.js 24・npm | アプリのビルド・テスト |
| git・gh | バージョン管理・GitHub の操作 |
| Python 3 | Claude Code のフック（`.claude/hooks/`）の実行 |
| Claude Code | コンテナ内での AI 開発 |
| Playwright のブラウザ（WebKit・Chromium） | Claude による動作確認 |

## コンテナ内での初回設定 (First-time Setup in Container)

```bash
gh auth login -h github.com   # GitHub にログインする（対話）
claude                        # Claude Code を起動してログインする（対話）
```

## Dev Container を使わない場合 (Without Dev Container)

WSL2 に Node.js 24 以上・git・gh・Python 3 が入っていれば，コンテナ無しでも開発できる（立ち上げ時の動作確認はこの構成で行った: Node.js 24.16.0，npm 11.13.0）．

```bash
node -v      # v24 以上であること
npm ci       # 依存パッケージをインストールする
```

## 動作確認用ブラウザの導入 (Browsers for Verification)

Claude による動作確認（`npm run verify`）は Playwright の WebKit と Chromium を使う．Dev Container では作成時に自動で導入される．コンテナを使わない場合は以下を実行する．

```bash
npx playwright install chromium webkit            # ブラウザ本体（~/.cache/ms-playwright に入る）
sudo npx playwright install-deps chromium webkit  # ブラウザが必要とする OS のライブラリ（apt で入る）
```

- 2 行目を実行していないと，ランナーが「検証不能: ... を起動できません」で終了する

## 動作確認 (Verification)

```bash
npm run check   # 型チェック・lint・整形チェック・テストがすべて通ること
npm run dev     # http://localhost:5173/ で「PitchTraining」と表示されること
npm run verify -- .verify/smoke/scenario.mjs   # 両方のブラウザで全チェックが PASS すること
```

## 既知の事項 (Known Issues)

- `npm ci` の後に「4 moderate severity vulnerabilities」と表示される．`vite-plugin-pwa` が依存する `workbox-build` 経由の `glob`・`minimatch` によるもので，ビルド時にだけ使われ，配信されるアプリには含まれない．`npm audit fix --force` は `vite-plugin-pwa` を古いメジャーバージョンに戻すため実行しない（修正版が出たら Dependabot の PR で取り込む）
- iPhone での確認は，GitHub Pages にデプロイされたものを Safari で開いて行う（Service Worker は HTTPS が必須のため．開発用サーバーに iPhone から直接つながない理由は [ENV_01_技術スタック](ENV_01_技術スタック.md) の「公開・CI」）
