# 検証プロファイル (Verify Profile)

verifier はこのファイルだけを頼りに検証する．検証中に「書いていなかったせいで間違えた」ことが起きたら，その場で追記する．

## 種別・検証手段 (Target & Method)

- 種別: サーバーを持たない静的な web アプリ（PWA）．利用端末は iPhone の Safari
- 手段: ランナーがアプリを本番と同じ方法でビルドしてローカルで配信し，ヘッドレスブラウザ（Playwright）でシナリオを実行する
- ブラウザ: WebKit（iPhone 15 相当の画面・タッチ操作）と Chromium（Pixel 7 相当）の両方で同じシナリオを実行する．iPhone の Safari に近いのは WebKit の結果
- 音は聴けないため，「どの音を鳴らしたか」はランナーが記録する再生ログ（`audioLog()`）で確認する

## 検証対象の環境 (Target Environments)

- ローカルの接続先: ランナーが起動する配信サーバー（`http://127.0.0.1:<空きポート>/`）のみ
- ローカル以外で許可する環境: なし
- 接続を禁止する環境（拒否リスト）: `https://rintohasegawa.github.io/PitchTraining/`（本番．どんな場合もアクセスしない）

※ ランナーは `localhost`・`127.0.0.1` 以外への通信を遮断し，遮断した URL を `result.json` の `blocked` に記録する．`blocked` が空でない場合は，アプリが外部へ通信しようとしたことを報告する（このアプリは外部通信をしない設計）．

## 実行コマンド (Run Command)

- シナリオの置き場所: `.verify/<概要（kebab-case）>/scenario.mjs`
- 実行コマンド: `node scripts/verify/run.mjs .verify/<概要>/scenario.mjs`
  - 片方のブラウザだけで実行する場合: 末尾に `--browser=webkit` または `--browser=chromium` を付ける
- 出力先: `.verify/<概要>/run-<日時>/`（`.gitignore` 済み．実行ごとに別ディレクトリ）
- 出力されるもの
  - `result.json`: チェックごとの成否（`checks`），遮断した外部通信（`blocked`），集計（`summary`）
  - `<ブラウザ>-<連番>-<チェック名>.png`: チェックごとのスクリーンショット（成否どちらでも残る）
  - `console.log`: ブラウザのコンソール出力とページ内エラー
  - `dist/`: この実行で使ったビルド成果物
- 終了コード: `0` 全チェック成功 / `1` 失敗したチェックあり / `2` 検証不能（前提条件を満たさない）

## 前提条件と確認方法 (Preconditions)

| 前提条件 | 確認方法 | 満たされない場合 |
| --- | --- | --- |
| 依存がインストール済み | `ls node_modules/playwright` | `npm ci` を実行してよい |
| ブラウザ本体が導入済み | `npx playwright install --list` | `npx playwright install chromium webkit` を実行してよい |
| ブラウザの動作に必要な OS のライブラリが導入済み | ランナーを実行し，終了コード `2` と「起動できません」が出ないこと | 検証不能とし，`sudo npx playwright install-deps chromium webkit` の実行を人間に案内する（sudo が必要なため自分では実行しない） |

※ ビルドと配信サーバーの起動・停止はランナーが行う．verifier は `npm run dev`・`npm run preview` を手作業で起動しない．

## 認証方法・ロール (Auth & Roles)

認証なし（ログイン機能・ロールは無い）．

## テストデータの規約 (Test Data Rules)

- 成績・設定はブラウザ内（IndexedDB）にだけ保存される．ランナーはブラウザごとに使い捨ての領域で起動し，終了時に破棄するため，検証データは残らない（命名規約・後始末の操作は不要）
- 1 つのシナリオの中ではデータが引き継がれる．「記録が無い状態」を前提にするチェックはシナリオの先頭に置く
- リポジトリ内のファイル（音源・設定等）を検証のために書き換えない

## 待ち方・操作の癖 (Waiting & Selectors)

- 画面の切り替えはページ遷移を伴わない．目的の要素の出現（`expect(...).toBeVisible()`）で待つ．固定時間の待機は最後の手段
- セレクタはロール・表示文言で指定する（`page.getByRole('button', { name: '...' })`）．推測で書かず，対象コンポーネントのソースで実際の文言を確認してから書く
- URL は相対パスで開く（`page.goto('./')`）．配信サーバーのポートは実行ごとに変わる
- 音はユーザー操作（タップ）の後でないと鳴らない．再生を確認するチェックは，ボタンのクリックの後に `audioLog()` を読む
- 出題はランダムである．「正解を選ぶ」操作が必要なときは，`audioLog()` の内容から正解を求めるか，正誤どちらでも成り立つ確認（回答後に正解が表示される等）にする
- オフラインの確認は，1 度オンラインで開いて `navigator.serviceWorker.ready` を待ってから `context.setOffline(true)` にする

## 再生ログの読み方 (Reading the Audio Log)

- 1 音 = 1 項目（`kind: 'buffer'`）．アプリは最も近い音源（C2〜C6 の C・D#・F#・A．`public/samples/piano/`）の再生速度を変えて鳴らす
- 鳴らした音の高さ（MIDI ノート番号）= `sample` の音名の番号 + `12 × log2(playbackRate)` + `detune / 100`（`detune` は常に 0）．例: `sample: 'Ds4.mp3'`（63），`playbackRate: 1.0595` → 64（E4）
- 音源の名前の `s` はシャープを表す（`Ds4` = D#4）．MIDI 番号は C4 = 60
- `when` は AudioContext の絶対時刻（秒）．同時に鳴らす音は `when` が等しく，順に鳴らす音は鳴らす間隔だけずれる
- 音声の有効化のために無音の HTML audio 要素を鳴らすことがあるが，再生ログには記録されない

## 既知のノイズ (Known Noise)

- ヘッドレスブラウザでは実際の音は出ない．音質・音量・消音スイッチ・イヤホンでの聞こえ方は確認できない（人間の確認項目）
- WebKit（Linux 版）は iPhone の Safari と同一ではない．ホーム画面への追加，画面ロック中の挙動，音の開始制限の厳密な挙動は再現されない（人間の確認項目）

## 禁止操作 (Prohibited Operations)

- ローカル以外への接続（本番の GitHub Pages を含む．CLI 経由も不可）
- 自分が起動していないプロセスの停止（人間が起動済みの開発サーバーには触らない）
- `sudo` を使う操作，`git` の状態を変える操作（コミット・ブランチ切り替え等）
- `.verify/` の配下以外のファイルの作成・変更
- `dist/`（リポジトリ直下）の削除・再ビルド（人間の確認用の成果物．ランナーは実行ごとの出力先にビルドする）

## シナリオのテンプレート (Scenario Template)

そのまま動く最小の例は `.verify/smoke/scenario.mjs` にある．

```js
import { expect } from 'playwright/test'

export default async function scenario({ page, context, check, audioLog, clearAudioLog, browserName }) {
  // 1 チェック = 「何がどうなるべきか」が分かる名前を付ける
  await check('トップ画面にアプリ名が表示される', async () => {
    await page.goto('./')
    await expect(page.getByRole('heading', { name: 'PitchTraining' })).toBeVisible()
  })

  // 音の確認: 操作の前にログを空にし，操作の後に読む
  await check('再生ボタンを押すと音が 2 つ鳴る', async () => {
    await clearAudioLog()
    await page.getByRole('button', { name: '再生' }).click()
    await expect.poll(async () => (await audioLog()).length).toBe(2)
  })
}
```

- 引数
  - `page`・`context`: Playwright の Page・BrowserContext（`context.setOffline(true)` でオフラインにできる）
  - `check(名前, 関数)`: 関数が例外を投げなければ成功．失敗しても次のチェックへ進み，成否どちらでもスクリーンショットを残す
  - `screenshot(名前)`: 任意のタイミングでスクリーンショットを残す
  - `audioLog()`: 鳴らした音の一覧を返す（`kind`・`when`・`frequency`・`playbackRate`・`detune`・`duration`・`sample`）
  - `clearAudioLog()`: 再生ログを空にする
  - `browserName`: `webkit` または `chromium`
- アサーションは `playwright/test` の `expect` を使う
- 配信サーバーの起動・停止，データの破棄はランナーが行うため，シナリオには書かない
