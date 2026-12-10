# 管理者用環境構築手順 (Admin Setup)

プロジェクト作成時に 1 回だけ行う初期設定．日常の環境構築は [ENV_02_環境構築手順](ENV_02_環境構築手順.md) を参照する．

## 前提 (Prerequisites)

- `gh auth login -h github.com` 済みであること
- リポジトリのルートで実行すること

## GitHub リポジトリの作成 (Create Repository)

GitHub Pages を無料プランで使うため，public リポジトリとして作成する．

```bash
gh repo create PitchTraining --public --source=. --remote=origin
```

## main ブランチの作成 (Create main)

このプロジェクトは最初のコミットを作業ブランチ `chore/project-setup` 上に作ったため，`main` が存在しない．PR の取り込み先として，最初のコミット（テンプレート一式）だけを `main` として push する．`main` への直接 push はこの 1 回だけとする．

```bash
git push origin "$(git rev-list --max-parents=0 chore/project-setup)":refs/heads/main
gh repo edit --default-branch main
git fetch origin
```

## セキュリティ設定 (Security Settings)

Dependabot alerts と Dependabot security updates はリポジトリごとに既定で OFF のため，作成直後に有効化する（冪等なので再実行してよい）．

```bash
gh api -X PUT repos/{owner}/{repo}/vulnerability-alerts        # Dependabot alerts
gh api -X PUT repos/{owner}/{repo}/automated-security-fixes    # Dependabot security updates
```

検証する．

```bash
gh api repos/{owner}/{repo}/vulnerability-alerts               # 成功（204）なら有効．404 なら無効
gh api repos/{owner}/{repo}/automated-security-fixes           # {"enabled":true,...} なら有効
```

- `PUT` が 403 になる場合は admin 権限またはトークンのスコープが不足している．GitHub の Settings → Code security から手動で有効にする

## GitHub Pages の有効化 (Enable GitHub Pages)

デプロイ元を GitHub Actions にして有効化する．

```bash
gh api -X POST repos/{owner}/{repo}/pages -f build_type=workflow
```

- 以後，`main` に取り込まれるたびに `.github/workflows/deploy.yml` が `https://rintohasegawa.github.io/PitchTraining/` へデプロイする
- 既に有効な場合は 409 が返る（そのままでよい）

## 立ち上げブランチの取り込み (Merge Setup Branch)

`chore/project-setup` を PR 経由で `main` に取り込む（Claude Code の `/commit push` または `/commit merge`）．

## iPhone への追加 (Add to Home Screen)

デプロイ完了後に 1 回だけ行う．

1. iPhone の Safari で `https://rintohasegawa.github.io/PitchTraining/` を開く
2. 共有ボタン →「ホーム画面に追加」を選ぶ
3. ホーム画面のアイコンから起動し，機内モードでも開けることを確認する

## 実施状況 (Status)

| 手順 | 状況 |
| --- | --- |
| GitHub リポジトリの作成 | 実施済み（2026-12-10） |
| main ブランチの作成 | 実施済み（2026-12-10） |
| セキュリティ設定 | 実施済み（2026-12-10） |
| GitHub Pages の有効化 | 実施済み（2026-12-10） |
| 立ち上げブランチの取り込み | 実施済み（2026-12-10．PR #1） |
| iPhone への追加 | 未実施 |
