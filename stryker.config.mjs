// ミューテーションテスト（Stryker）の設定．手動実行用で，`npm run check` と CI には組み込まない
// 実行: npm run test:mutation（docs/02_ENV/ENV_04_開発コマンド.md）

/** @type {import('@stryker-mutator/api/core').PartialStrykerOptions} */
export default {
  testRunner: 'vitest',
  plugins: ['@stryker-mutator/vitest-runner'],
  vitest: {
    configFile: 'vitest.stryker.config.mjs',
  },
  // 対象は出題層だけ．画面・音・保存の層は jsdom や IndexedDB を使うテストが遅いため含めない
  mutate: ['src/quiz/**/*.ts', '!src/quiz/**/*.test.ts'],
  // テストの実行に要らないものは作業用の複製（.stryker-tmp/）に含めない
  ignorePatterns: ['.claude', '.verify', 'coverage', 'dev-dist', 'dist', 'docs', 'public'],
  // Stryker は tsconfig の書き換え（リポジトリ外への参照の補正）に TypeScript の JS API を使うが，
  // TypeScript 7 にはその API が無く異常終了する．このプロジェクトの tsconfig は外を参照しないため，
  // 存在しないパスを指定して書き換えを行わせない
  tsconfigFile: '.stryker-tmp/no-tsconfig.json',
  reporters: ['clear-text', 'progress', 'html'],
  // 端末には生き残ったミュータントと集計表だけを出す（テストの一覧は長いため省く）
  clearTextReporter: { logTests: false },
  htmlReporter: { fileName: 'reports/mutation/mutation.html' },
  tempDirName: '.stryker-tmp',
  // まずは計測用．スコアが低くてもコマンドを失敗させない
  thresholds: { high: 80, low: 60, break: null },
}
