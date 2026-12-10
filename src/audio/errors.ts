// 画面で出すメッセージが異なるため，読み込みの失敗と開始の失敗を別の型にする（error-handling「層ごとの方針」）

/** 音源の読み込みに失敗した（「音の読み込みに失敗しました」と「再読み込み」を出す） */
export class SampleLoadError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options)
    this.name = 'SampleLoadError'
  }
}

/** 音声を開始できない（タップ前など．「タップして音を有効にする」を出す） */
export class AudioStartError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options)
    this.name = 'AudioStartError'
  }
}
