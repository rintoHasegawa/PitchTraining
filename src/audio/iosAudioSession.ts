// iPhone の消音スイッチ対策．
// iOS の Safari は Web Audio を「消音スイッチに従う」種類の音として扱うため，スイッチが入っていると鳴らない．
// 音声セッションを「再生（playback）」の種類にすると，音楽アプリと同じく消音スイッチに関係なく鳴る

const SILENT_SAMPLE_RATE = 8000
const SILENT_SAMPLE_COUNT = 800 // 0.1 秒
// 8 ビットの PCM は 128 が無音（符号なしのため中央の値）
const SILENT_SAMPLE_VALUE = 128

let silentAudio: HTMLAudioElement | null = null

/** 無音の WAV（8 ビット・モノラル）を data: URL で作る（ファイルを同梱せず，外部通信もしないため） */
function createSilentWavDataUrl(): string {
  const headerSize = 44
  const bytes = new Uint8Array(headerSize + SILENT_SAMPLE_COUNT)
  const view = new DataView(bytes.buffer)
  const writeText = (offset: number, text: string) => {
    for (let i = 0; i < text.length; i++) view.setUint8(offset + i, text.charCodeAt(i))
  }
  writeText(0, 'RIFF')
  view.setUint32(4, headerSize - 8 + SILENT_SAMPLE_COUNT, true)
  writeText(8, 'WAVE')
  writeText(12, 'fmt ')
  view.setUint32(16, 16, true) // fmt チャンクの長さ
  view.setUint16(20, 1, true) // PCM
  view.setUint16(22, 1, true) // モノラル
  view.setUint32(24, SILENT_SAMPLE_RATE, true)
  view.setUint32(28, SILENT_SAMPLE_RATE, true) // 1 秒あたりのバイト数
  view.setUint16(32, 1, true) // 1 サンプルのバイト数
  view.setUint16(34, 8, true) // ビット数
  writeText(36, 'data')
  view.setUint32(40, SILENT_SAMPLE_COUNT, true)
  bytes.fill(SILENT_SAMPLE_VALUE, headerSize)
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return `data:audio/wav;base64,${btoa(binary)}`
}

/** Safari 16.4 以降の Audio Session API が使えれば，音声セッションの種類を直接「再生」にする */
function setAudioSessionType(): boolean {
  // Audio Session API は TypeScript の型定義に無いため，存在を確かめてから使う
  const session: unknown = Reflect.get(navigator, 'audioSession')
  if (typeof session !== 'object' || session === null || !('type' in session)) return false
  return Reflect.set(session, 'type', 'playback')
}

/**
 * HTML の audio 要素を鳴らすと，iOS は音声セッションを「再生」に切り替える．
 * 無音を鳴らしてこれを起こす（タップの処理の中で呼ぶ必要がある）
 */
function playSilentAudio(): void {
  if (silentAudio === null) {
    silentAudio = document.createElement('audio')
    silentAudio.src = createSilentWavDataUrl()
    silentAudio.preload = 'auto'
    silentAudio.controls = false
    // AirPlay 等の出力先の選択に出さない
    silentAudio.disableRemotePlayback = true
  }
  if (!silentAudio.paused) return
  silentAudio.play().catch((error: unknown) => {
    // 消音スイッチへの対処ができないだけで，消音スイッチが切れていれば音は鳴るため，練習は続ける
    console.error('消音スイッチへの対処に失敗しました', error)
  })
}

/** 消音スイッチが入っていても鳴るようにする．タップの処理の中で（await より前に）呼ぶ */
export function enablePlaybackSession(): void {
  if (setAudioSessionType()) return
  playSilentAudio()
}
