# 開発進捗ログ

<!--
本ファイルは追記型のフル進捗ログ．

- 最新エントリは下に追記する（時系列順．古いものが上，新しいものが下）
- CLAUDE.md の「開発進捗」セクションは最新 1 行のみ（上書き運用）
- 詳細・失敗パターン・設計判断はすべて本ファイルに残す
- 書式・運用ルールは .claude/rules/progress-log.md を参照
  （本ファイルの編集時に自動ロードされる）
-->

- [x] **立ち上げ: 前提確認・方針決定**: プロジェクト名を PitchTraining，開発モードを solo に確定し，要件定義書を作成．
  提供形態は PWA を選択（無料の Apple ID での直接インストールは署名が 7 日で切れ，Dev Container だけでビルドもできないため）．
- [x] **立ち上げ: 技術選定**: TypeScript + Vite + React の静的 PWA とし，GitHub Pages で公開する構成に決定．
  音はピアノのサンプル音源を同梱して Web Audio API で再生する（電子音は実際の楽器と聞こえ方が離れるため不採用．Tone.js は用途に対して大きいため不採用）．
- [x] **立ち上げ: 環境構築**: Vite + React + TypeScript の雛形，PWA・テスト・lint の設定，Dev Container，CI・デプロイのワークフロー，Dependabot の設定を追加し，型チェック・lint・テスト・ビルドが通ることを WSL2 上で確認．
  lint は当初案の ESLint ではなく oxlint を採用（Vite の公式テンプレートの標準が oxlint に変わっていたため）．
  GitHub リポジトリ（public）を作成し，最初のコミットだけを main として push．Dependabot と GitHub Pages を有効化．
  人間の確認を減らすため，Playwright（WebKit・Chromium）でアプリを操作する動作確認ランナーと検証プロファイルを追加．音は聴けないので，再生ログを記録して「どの音を鳴らしたか」を確認する方式にした．
  未実施: ブラウザ用 OS ライブラリの導入（sudo が必要），Dev Container の起動確認（Docker が WSL2 から使えなかった）．
