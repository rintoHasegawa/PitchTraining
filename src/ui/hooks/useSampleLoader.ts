import { useCallback, useEffect, useState } from 'react'

import { areSamplesLoaded, loadSamples } from '../../audio/player.ts'

export type SampleLoadStatus = 'loading' | 'ready' | 'failed'

export type SampleLoader = {
  readonly status: SampleLoadStatus
  /** 読み込みに失敗したときに読み込み直す（「再読み込み」ボタン） */
  readonly retry: () => void
}

/** 音源を読み込み，その状態を返す（SPEC_01「起動と更新」: 読み込みが終わるまで練習を始めさせない） */
export function useSampleLoader(): SampleLoader {
  const [status, setStatus] = useState<SampleLoadStatus>(() =>
    areSamplesLoaded() ? 'ready' : 'loading',
  )
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let isActive = true
    loadSamples().then(
      () => {
        if (isActive) setStatus('ready')
      },
      (error: unknown) => {
        console.error('音源の読み込みに失敗しました', error)
        if (isActive) setStatus('failed')
      },
    )
    return () => {
      isActive = false
    }
  }, [attempt])

  const retry = useCallback(() => {
    setStatus('loading')
    setAttempt((count) => count + 1)
  }, [])

  return { status, retry }
}
