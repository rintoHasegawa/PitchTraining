---
paths: ["src/**", "scripts/**", "vite.config.ts"]
---

# コーディング規約 (Coding Style)

TypeScript・React のコードを書くときは本ルールに従うこと．基本は [Google TypeScript Style Guide](https://google.github.io/styleguide/tsguide.html) と [React の公式ドキュメント](https://react.dev/learn)（Rules of React）に則り，ここにはこのプロジェクトで決めたこと・標準と異なることだけを書く．

## 整形・lint (Formatting & Lint)

- 整形は Prettier に任せる（`.prettierrc`: セミコロンなし・シングルクォート・1 行 100 文字）．手で揃えない
- lint は oxlint（`.oxlintrc.json`）．警告を出したままにしない．抑止コメント（`// oxlint-disable-*`）を使う場合は理由を同じ行に書く
- コミット前に `npm run check` が通ること

## 命名 (Naming)

| 対象 | 書式 | 例 |
| --- | --- | --- |
| 変数・関数 | camelCase | `pickQuestion`，`answeredAt` |
| 型・インターフェース・React コンポーネント | PascalCase | `Question`，`IntervalSettings`，`PracticeScreen` |
| 定数（モジュール直下の不変の値） | UPPER_SNAKE_CASE | `A4_FREQUENCY`，`DEFAULT_INTERVAL_SETTINGS` |
| コンポーネントのファイル | PascalCase.tsx | `PracticeScreen.tsx` |
| それ以外のファイル | camelCase.ts | `interval.ts`，`answerRepository.ts` |
| CSS Modules | コンポーネントと同名 | `PracticeScreen.module.css` |

- 音楽用語は [SPEC_03_データ設計](../../docs/04_SPEC/SPEC_03_データ設計.md) の表記に揃える（正解のキー `P5`・`m7`，MIDI ノート番号 `midi`，音名 `noteName` 等）．同じものを別の名前で呼ばない
- 真偽値は `is`・`has`・`can` で始める（`isCorrect`，`hasReference`）
- 単位があり得る数値は名前に単位を含める（`durationSec`，`startMs`）．時間の単位は，音（Web Audio）は秒，日時（記録）はミリ秒

## 型 (Types)

- strict（TypeScript 7 の既定）を前提にする．`any` は使わない．外から来た値（IndexedDB から読んだ値等）は `unknown` として受け取り，検証してから型を付ける
- 型アサーション（`as`）と非 null アサーション（`!`）は，型で表現できない事情がある場合だけ使い，理由をコメントに書く（例外: `main.tsx` の `#root` 取得）
- 取り得る値が決まっている文字列はユニオン型で表す（`type Training = 'interval' | 'note' | 'chord' | 'melody'`）．`enum` は使わない（`erasableSyntaxOnly` のため）
- 値の一覧と型を両方使う場合は `as const` の配列から型を作る（`const INTERVAL_KEYS = [...] as const; type IntervalKey = (typeof INTERVAL_KEYS)[number]`）
- 型だけの import は `import type` を使う（`verbatimModuleSyntax` のため）
- データの形は `type` で定義する．`interface` はクラスに実装させる場合だけ使う
- 出題層のデータは読み取り専用として扱い，配列・オブジェクトを書き換えずに新しい値を返す

## 関数・モジュール (Functions & Modules)

- export は名前付き export にする．default export は使わない（例外: 設定ファイル等，ツールが default export を要求するもの．`App.tsx` は雛形由来のため，画面を作る時に名前付きに直す）
- import 文の拡張子は付けて書く（`./interval.ts`）．雛形と揃えるため
- import は「外部パッケージ → 別の層（`../`）→ 同じフォルダ（`./`）→ CSS」の順に並べ，グループ間を空行で区切る
- 乱数と現在時刻を関数の中で直接取らない（`Math.random()`・`Date.now()`）．引数で受け取る（テストで結果を固定するため．[SPEC_03](../../docs/04_SPEC/SPEC_03_データ設計.md)「アプリの構成」）
- 1 ファイルが 300 行を超えたら，役割で分けられないか検討する

## React (React)

- 関数コンポーネントと Hooks だけを使う．クラスコンポーネントは使わない
- props の型は `type <コンポーネント名>Props` としてコンポーネントの直前に定義する
- 画面の状態の遷移が複雑な場合（練習画面の「出題中 → 回答済み → 次へ」等）は `useReducer` を使い，reducer は React に依存しない純粋な関数として別ファイルに置く（単体テストできるように）
- 音楽の計算・成績の集計をコンポーネントの中に書かない（出題層の関数を呼ぶ）
- 状態管理ライブラリは入れない．画面をまたぐ状態は Context で渡す
- スタイルは CSS Modules に書く．インラインの `style` は動的に決まる値（進捗バーの幅等）だけに使う
- タップできる要素は `button` 要素にし，見た目の文言をそのまま名前（アクセシブルネーム）にする．`.claude/verify-profile.md` のとおり，テストと動作確認は役割と文言で要素を探す
- タップ領域は 44 × 44 CSS px 以上にする（iPhone の片手操作のため）

## コメント (Comments)

- コメントは日本語で書く．「何をしているか」ではなく「なぜそうしているか」を書く（iPhone 固有の対処，音楽上の理由等）
- export する関数・型には，役割が名前だけで伝わらない場合に限り，1〜2 行の JSDoc（`/** ... */`）を付ける
- 仕様書に根拠がある処理は，参照先を書いてよい（例: `// SPEC_02「出題」: 同じ問題を 2 問続けて出さない`）
- コメントアウトしたコードを残さない
