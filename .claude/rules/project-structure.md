---
paths: ["src/**", "public/**", "scripts/**"]
---

# ディレクトリ構成 (Project Structure)

ファイルを追加・移動するときは本ルールに従うこと．層の分け方と依存の向きは [SPEC_03_データ設計](../../docs/04_SPEC/SPEC_03_データ設計.md)「アプリの構成」を正とする．

## 構成 (Layout)

```text
PitchTraining/
├── public/
│   ├── favicon.svg             # アイコンの元絵（PNG は scripts/generateIcons.mjs で作る）
│   ├── apple-touch-icon.png    # iPhone のホーム画面用（180×180）
│   ├── pwa-192x192.png・pwa-512x512.png
│   └── samples/piano/          # ピアノ音源（MP3）と出典・ライセンス表記（LICENSE.txt）
├── scripts/
│   ├── generateIcons.mjs       # favicon.svg からアイコンの PNG を作る（図柄を変えたときだけ実行）
│   └── verify/run.mjs          # 動作確認ランナー（.claude/verify-profile.md）
├── src/
│   ├── main.tsx                # 起動処理（React の描画と Service Worker の登録）
│   ├── App.tsx                 # 画面の切り替え
│   ├── index.css               # アプリ全体のスタイル（色・文字の大きさの変数）
│   ├── quiz/                   # 出題層
│   │   ├── music/              #   音楽の知識（音名・音程・和音・MIDI 番号の変換）
│   │   ├── interval/           #   練習ごとの問題の生成・正誤判定・設定の初期値
│   │   ├── note/
│   │   ├── chord/
│   │   ├── melody/
│   │   └── stats/              #   成績の集計
│   ├── audio/                  # 音層（音源の読み込み・再生．iPhone 固有の対処）
│   ├── storage/                # 保存層（Dexie のデータベース定義・設定と回答記録の読み書き）
│   ├── ui/                     # 画面層
│   │   ├── screens/            #   画面（SPEC_01 の画面 1 つ = 1 フォルダ）
│   │   ├── components/         #   複数の画面で使う部品
│   │   └── hooks/              #   複数の画面で使う Hooks
│   └── test/                   # テストの共通設定・テスト用の補助関数
└── .verify/<概要>/scenario.mjs  # 動作確認のシナリオ
```

- フォルダは中に置くファイルができた時点で作る．空のフォルダを先に作らない
- 上の構成に当てはまらないファイルを置く場合は，置き場所を決めて本ルールに追記する

## 依存の向き (Dependencies)

| 層 | import してよいもの |
| --- | --- |
| `quiz/` | `quiz/` の中だけ（React・Dexie・Web Audio API・DOM を使わない） |
| `audio/` | `quiz/music/`（音の高さの型と変換）だけ |
| `storage/` | `quiz/` の型（問題・設定・回答記録）と Dexie |
| `ui/` | すべての層 |

- 下の層から上の層（`ui/` 等）を import しない
- `ui/` から IndexedDB・Dexie・Web Audio API を直接呼ばない（必ず `storage/`・`audio/` の関数を通す）
- `storage/` は Dexie の型を外に出さない．他の層には普通の配列・オブジェクトで返す

## ファイルの置き方 (File Placement)

- テストは対象のファイルと同じフォルダに `<対象>.test.ts(x)` として置く
- 1 つの画面に固有の部品・CSS・reducer は，その画面のフォルダに置く．2 つ以上の画面で使うようになったら `ui/components/` に移す
- 練習の種類ごとのフォルダ（`quiz/interval/` 等）は同じ構成にそろえる（`generate.ts`: 問題の生成，`judge.ts`: 正誤判定，`settings.ts`: 設定の型・初期値・検証）
- フォルダの外に公開するものを `index.ts` にまとめる「バレルファイル」は作らない．使う側は実際のファイルを直接 import する
- 音源は `public/samples/piano/` に置き，ファイル名は音名にする（`C4.mp3`，`Ds4.mp3`．`#` は URL で扱いにくいため `s` で表す）
