import { useState } from 'react'

import { DEFAULT_APP_SETTINGS } from './quiz/appSettings.ts'
import { DEFAULT_INTERVAL_SETTINGS } from './quiz/interval/settings.ts'
import type { Random } from './quiz/music/random.ts'
import { TRAINING_NAMES } from './quiz/record.ts'
import type { Training } from './quiz/record.ts'
import { useSampleLoader } from './ui/hooks/useSampleLoader.ts'
import { HomeScreen } from './ui/screens/home/HomeScreen.tsx'
import { createIntervalPractice } from './ui/screens/practice/intervalPractice.ts'
import { PracticeScreen } from './ui/screens/practice/PracticeScreen.tsx'

/**
 * 表示中の画面．ホーム画面から起動するアプリでアドレスバーが無いため，URL は切り替えずに state で切り替える
 * （SPEC_01「画面遷移」）．画面を追加するときはここに種類を足す
 */
type Screen = { readonly name: 'home' } | { readonly name: 'practice'; readonly training: Training }

/** 練習画面を作ってある練習（それ以外はホームで「準備中」にする） */
const AVAILABLE_TRAININGS: readonly Training[] = ['interval']

const random: Random = () => Math.random()

function renderPractice(training: Training, onExit: () => void) {
  switch (training) {
    case 'interval':
      return (
        <PracticeScreen
          title={TRAINING_NAMES.interval}
          definition={createIntervalPractice(DEFAULT_INTERVAL_SETTINGS, random)}
          isAutoAdvance={DEFAULT_APP_SETTINGS.autoAdvance}
          onExit={onExit}
        />
      )
    case 'note':
    case 'chord':
    case 'melody':
      throw new Error(`練習画面がまだありません: ${training}`)
  }
}

export function App() {
  const [screen, setScreen] = useState<Screen>({ name: 'home' })
  const samples = useSampleLoader()

  function goHome() {
    setScreen({ name: 'home' })
  }

  switch (screen.name) {
    case 'home':
      return (
        <HomeScreen
          sampleStatus={samples.status}
          availableTrainings={AVAILABLE_TRAININGS}
          onRetryLoad={samples.retry}
          onStartPractice={(training) => setScreen({ name: 'practice', training })}
        />
      )
    case 'practice':
      return renderPractice(screen.training, goHome)
  }
}
