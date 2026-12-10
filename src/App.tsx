import { useState } from 'react'

import { startAudio } from './audio/player.ts'
import { validateAppSettings } from './quiz/appSettings.ts'
import type { AppSettings } from './quiz/appSettings.ts'
import type { IntervalQuestion } from './quiz/interval/generate.ts'
import { validateIntervalSettings } from './quiz/interval/settings.ts'
import type { IntervalKey } from './quiz/music/interval.ts'
import type { Random } from './quiz/music/random.ts'
import { TRAINING_NAMES } from './quiz/record.ts'
import type { AnswerRecord, Training } from './quiz/record.ts'
import { APP_SETTING_KEY, trainingSettingKey } from './storage/settings.ts'
import { ComingSoonScreen } from './ui/components/ComingSoonScreen.tsx'
import { useAnswerRecorder } from './ui/hooks/useAnswerRecorder.ts'
import { useSampleLoader } from './ui/hooks/useSampleLoader.ts'
import { loadSettingOrDefault } from './ui/hooks/useStoredSetting.ts'
import { HomeScreen } from './ui/screens/home/HomeScreen.tsx'
import { createIntervalPractice } from './ui/screens/practice/intervalPractice.ts'
import type { PracticeDefinition } from './ui/screens/practice/practiceDefinition.ts'
import { PracticeScreen } from './ui/screens/practice/PracticeScreen.tsx'
import { RecordsScreen } from './ui/screens/records/RecordsScreen.tsx'
import { ResultScreen } from './ui/screens/result/ResultScreen.tsx'
import { TrainingSettingsScreen } from './ui/screens/trainingSettings/TrainingSettingsScreen.tsx'

/** 練習を始めるときに保存から読んだ設定で作る，練習 1 回分の材料．練習を追加するときはここに種類を足す */
type PracticeSetup = {
  readonly training: 'interval'
  readonly definition: PracticeDefinition<IntervalQuestion, IntervalKey>
  readonly appSettings: AppSettings
}

/**
 * 表示中の画面．ホーム画面から起動するアプリでアドレスバーが無いため，URL は切り替えずに state で切り替える
 * （SPEC_01「画面遷移」）．画面を追加するときはここに種類を足す
 */
type Screen =
  | { readonly name: 'home' }
  | { readonly name: 'practice'; readonly sessionId: string; readonly setup: PracticeSetup }
  | {
      readonly name: 'result'
      readonly training: Training
      readonly sessionId: string
      readonly records: readonly AnswerRecord[]
      readonly appSettings: AppSettings
    }
  | { readonly name: 'trainingSettings'; readonly training: Training }
  | { readonly name: 'records' }
  | { readonly name: 'appSettings' }

/** 練習画面を作ってある練習（それ以外はホームで「準備中」にする） */
const AVAILABLE_TRAININGS: readonly Training[] = ['interval']

const random: Random = () => Math.random()

/** 練習 1 回分をまとめる ID（SPEC_03「回答記録」の sessionId．練習の開始ごとに発行する） */
function issueSessionId(): string {
  // crypto.randomUUID は安全な接続（https・localhost）でしか使えない．開発中に LAN の IP で開いた場合に備える
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`
}

/** 保存された設定（不正な項目は初期値）で練習を用意する（SPEC_03「設定」） */
async function loadPracticeSetup(training: Training): Promise<PracticeSetup> {
  const appSettings = await loadSettingOrDefault(APP_SETTING_KEY, validateAppSettings)
  switch (training) {
    case 'interval': {
      const settings = await loadSettingOrDefault(
        trainingSettingKey('interval'),
        validateIntervalSettings,
      )
      return { training, definition: createIntervalPractice(settings, random), appSettings }
    }
    case 'note':
    case 'chord':
    case 'melody':
      throw new Error(`練習画面がまだありません: ${training}`)
  }
}

type PracticeSessionProps = {
  readonly sessionId: string
  readonly setup: PracticeSetup
  /** 終了したとき．records はこの練習の回答（回答した順） */
  readonly onFinish: (records: readonly AnswerRecord[]) => void
}

/** 練習画面を包み，回答を記録する（練習 1 回 = 1 つの sessionId） */
function PracticeSession({ sessionId, setup, onFinish }: PracticeSessionProps) {
  const recorder = useAnswerRecorder(setup.training, sessionId)
  const handleExit = () => onFinish(recorder.records)

  switch (setup.training) {
    case 'interval':
      return (
        <PracticeScreen
          title={TRAINING_NAMES.interval}
          definition={setup.definition}
          isAutoAdvance={setup.appSettings.autoAdvance}
          hasSaveError={recorder.hasSaveError}
          onAnswered={recorder.record}
          onExit={handleExit}
        />
      )
  }
}

export function App() {
  const [screen, setScreen] = useState<Screen>({ name: 'home' })
  const samples = useSampleLoader()

  function goHome() {
    setScreen({ name: 'home' })
  }

  /** 音声を開始した後に呼ぶ（設定を読んでから練習画面に切り替える） */
  function startPractice(training: Training) {
    void loadPracticeSetup(training).then((setup) =>
      setScreen({ name: 'practice', sessionId: issueSessionId(), setup }),
    )
  }

  function retryPractice(training: Training) {
    // iOS はタップの処理の中でないと音声を開始できないため，読み込みより前に呼ぶ．
    // 開始できなくても練習画面の「タップして音を有効にする」で開始し直せるので，そのまま進む
    startAudio().catch((error: unknown) => console.error('音声を開始できませんでした', error))
    startPractice(training)
  }

  function finishPractice(
    setup: PracticeSetup,
    sessionId: string,
    records: readonly AnswerRecord[],
  ) {
    // SPEC_01「画面遷移」: 1 問以上回答していれば結果画面を経由する
    if (records.length === 0) {
      goHome()
      return
    }
    setScreen({
      name: 'result',
      training: setup.training,
      sessionId,
      records,
      appSettings: setup.appSettings,
    })
  }

  switch (screen.name) {
    case 'home':
      return (
        <HomeScreen
          sampleStatus={samples.status}
          availableTrainings={AVAILABLE_TRAININGS}
          onRetryLoad={samples.retry}
          onStartPractice={startPractice}
          onOpenTrainingSettings={(training) => setScreen({ name: 'trainingSettings', training })}
          onOpenRecords={() => setScreen({ name: 'records' })}
          onOpenAppSettings={() => setScreen({ name: 'appSettings' })}
        />
      )
    case 'practice':
      return (
        <PracticeSession
          key={screen.sessionId}
          sessionId={screen.sessionId}
          setup={screen.setup}
          onFinish={(records) => finishPractice(screen.setup, screen.sessionId, records)}
        />
      )
    case 'result':
      return (
        <ResultScreen
          training={screen.training}
          sessionId={screen.sessionId}
          records={screen.records}
          notation={screen.appSettings.notation}
          onRetry={() => retryPractice(screen.training)}
          onHome={goHome}
        />
      )
    case 'trainingSettings':
      return <TrainingSettingsScreen training={screen.training} onBack={goHome} />
    case 'records':
      return <RecordsScreen onBack={goHome} />
    case 'appSettings':
      // アプリの設定画面（SPEC_01「アプリの設定画面」）を作ったら差し替える
      return <ComingSoonScreen title="設定" onBack={goHome} />
  }
}
