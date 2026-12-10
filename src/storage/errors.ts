// 保存層の失敗を，画面で「保存できませんでした」と出し分けられる専用の型にする（error-handling「層ごとの方針」）

/** IndexedDB への読み書きに失敗した（cause に元の例外を入れる） */
export class StorageError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options)
    this.name = 'StorageError'
  }
}

/** 保存層の処理を実行し，失敗したら StorageError で投げ直す（Dexie の例外を外に出さないため） */
export async function withStorageError<T>(message: string, run: () => Promise<T>): Promise<T> {
  try {
    return await run()
  } catch (error) {
    throw new StorageError(message, { cause: error })
  }
}
