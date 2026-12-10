import { useEffect, useEffectEvent } from 'react'

import { AudioStartError } from '../../audio/errors.ts'
import { playNotes, stopAllNotes } from '../../audio/player.ts'
import { totalDurationSec } from '../../quiz/music/scheduledNote.ts'
import type { ScheduledNote } from '../../quiz/music/scheduledNote.ts'

// SPEC_01「1 問の流れ」: 正解だった場合は 1 秒後に自動で次へ進む
const AUTO_ADVANCE_DELAY_MS = 1000

/** 正解時の自動送りまでの時間．回答後にもう一度鳴らす問題の音が鳴り終わってから 1 秒待つ */
function autoAdvanceDelayMs(notes: readonly ScheduledNote[]): number {
  return totalDurationSec(notes) * 1000 + AUTO_ADVANCE_DELAY_MS
}

/** 前の音を止めてから鳴らす */
export function play(notes: readonly ScheduledNote[]): void {
  // 前の音を残さない（もう一度聴く・聴き比べ・次へで音が重ならないように）
  stopAllNotes()
  try {
    playNotes(notes)
  } catch (error) {
    if (!(error instanceof AudioStartError)) throw error
    // Web Audio API が使えない端末．練習の操作は続けられるようにする
    console.error('音を再生できませんでした', error)
  }
}

type PracticePlaybackOptions = {
  /** 今の問題の音 */
  readonly questionNotes: readonly ScheduledNote[]
  /** 正解して自動送りを待っているか（自動送りの設定が有効で，正解した後） */
  readonly isWaitingAutoAdvance: boolean
  /** 次の問題へ進む（自動送りの時間が来たら呼ぶ） */
  readonly onAdvance: () => void
}

/** 練習画面の音の流れ（1 問目の自動再生と，正解時の自動送り）．練習の種類によらず共通 */
export function usePracticePlayback({
  questionNotes,
  isWaitingAutoAdvance,
  onAdvance,
}: PracticePlaybackOptions): void {
  // SPEC_01「1 問の流れ」: 1 問目の音は画面を開いた時点で自動で鳴らす
  // 鳴らせなかった場合は「もう一度聴く」のタップで鳴らせる
  const playFirstQuestion = useEffectEvent(() => play(questionNotes))
  useEffect(() => {
    playFirstQuestion()
    return () => stopAllNotes()
  }, [])

  const autoAdvance = useEffectEvent(() => onAdvance())
  const autoAdvanceDelay = autoAdvanceDelayMs(questionNotes)
  useEffect(() => {
    if (!isWaitingAutoAdvance) return
    const timer = setTimeout(autoAdvance, autoAdvanceDelay)
    return () => clearTimeout(timer)
  }, [isWaitingAutoAdvance, autoAdvanceDelay])
}
