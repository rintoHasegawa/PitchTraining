import { useState } from 'react'

import { startAudio } from './audio/player.ts'
import { validateAppSettings } from './quiz/appSettings.ts'
import type { AppSettings } from './quiz/appSettings.ts'
import type { ChordQuestion } from './quiz/chord/generate.ts'
import { validateChordSettings } from './quiz/chord/settings.ts'
import type { IntervalQuestion } from './quiz/interval/generate.ts'
import { validateIntervalSettings } from './quiz/interval/settings.ts'
import { validateMelodySettings } from './quiz/melody/settings.ts'
import type { MelodySettings } from './quiz/melody/settings.ts'
import type { ChordKey } from './quiz/music/chord.ts'
import type { IntervalKey } from './quiz/music/interval.ts'
import type { NoteNotation, PitchClass } from './quiz/music/note.ts'
import type { Random } from './quiz/music/random.ts'
import type { NoteQuestion } from './quiz/note/generate.ts'
import { validateNoteSettings } from './quiz/note/settings.ts'
import { TRAINING_NAMES, TRAININGS } from './quiz/record.ts'
import type { AnswerRecord, Training } from './quiz/record.ts'
import { deleteAllAnswers } from './storage/answers.ts'
import { APP_SETTING_KEY, trainingSettingKey } from './storage/settings.ts'
import { useAnswerRecorder } from './ui/hooks/useAnswerRecorder.ts'
import { useSampleLoader } from './ui/hooks/useSampleLoader.ts'
import { loadSettingOrDefault, useStoredSetting } from './ui/hooks/useStoredSetting.ts'
import { AppSettingsScreen } from './ui/screens/appSettings/AppSettingsScreen.tsx'
import { HomeScreen } from './ui/screens/home/HomeScreen.tsx'
import { MelodyPracticeScreen } from './ui/screens/melody/MelodyPracticeScreen.tsx'
import { createChordPractice } from './ui/screens/practice/chordPractice.ts'
import { createIntervalPractice } from './ui/screens/practice/intervalPractice.ts'
import { createNotePractice } from './ui/screens/practice/notePractice.ts'
import type { PracticeDefinition } from './ui/screens/practice/practiceDefinition.ts'
import { PracticeScreen } from './ui/screens/practice/PracticeScreen.tsx'
import { RecordsScreen } from './ui/screens/records/RecordsScreen.tsx'
import { ResultScreen } from './ui/screens/result/ResultScreen.tsx'
import { TrainingSettingsScreen } from './ui/screens/trainingSettings/TrainingSettingsScreen.tsx'

/**
 * 練習を始めるときに保存から読んだ設定で作る，練習 1 回分の材料．
 * definition はここで 1 度だけ作り，描画のたびに作り直さない（練習画面は初期化時に generate を呼ぶため）
 */
type PracticeSetup =
  | {
      readonly training: 'interval'
      readonly definition: PracticeDefinition<IntervalQuestion, IntervalKey>
      readonly appSettings: AppSettings
    }
  | {
      readonly training: 'note'
      readonly definition: PracticeDefinition<NoteQuestion, PitchClass>
      readonly appSettings: AppSettings
    }
  | {
      readonly training: 'chord'
      readonly definition: PracticeDefinition<ChordQuestion, ChordKey>
      readonly appSettings: AppSettings
    }
  | {
      // メロディは順番に入力する専用の画面で，選択肢の定義を使わない
      readonly training: 'melody'
      readonly settings: MelodySettings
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
  | {
      readonly name: 'trainingSettings'
      readonly training: Training
      readonly notation: NoteNotation
    }
  | { readonly name: 'records' }
  | { readonly name: 'appSettings' }

/** 練習画面を作ってある練習（それ以外はホームで「準備中」にする） */
const AVAILABLE_TRAININGS: readonly Training[] = TRAININGS

const random: Random = () => Math.random()

/** 練習 1 回分をまとめる ID（SPEC_03「回答記録」の sessionId．練習の開始ごとに発行する） */
function issueSessionId(): string {
  // crypto.randomUUID は安全な接続（https・localhost）でしか使えない．開発中に LAN の IP で開いた場合に備える
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`
}

/** 保存された設定（不正な項目は初期値）で練習を用意する（SPEC_03「設定」） */
async function loadPracticeSetup(training: Training): Promise<PracticeSetup> {
  const appSettings = await loadAppSettingsOrDefault()
  switch (training) {
    case 'interval': {
      const settings = await loadSettingOrDefault(
        trainingSettingKey('interval'),
        validateIntervalSettings,
      )
      return {
        training,
        definition: createIntervalPractice(settings, random, appSettings.notation),
        appSettings,
      }
    }
    case 'note': {
      const settings = await loadSettingOrDefault(trainingSettingKey('note'), validateNoteSettings)
      return {
        training,
        definition: createNotePractice(settings, random, appSettings.notation),
        appSettings,
      }
    }
    case 'chord': {
      const settings = await loadSettingOrDefault(
        trainingSettingKey('chord'),
        validateChordSettings,
      )
      return {
        training,
        definition: createChordPractice(settings, random, appSettings.notation),
        appSettings,
      }
    }
    case 'melody': {
      const settings = await loadSettingOrDefault(
        trainingSettingKey('melody'),
        validateMelodySettings,
      )
      return { training, settings, appSettings }
    }
  }
}

function loadAppSettingsOrDefault(): Promise<AppSettings> {
  return loadSettingOrDefault(APP_SETTING_KEY, validateAppSettings)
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
  // 選択式の練習画面に共通で渡すもの
  const commonProps = {
    title: TRAINING_NAMES[setup.training],
    isAutoAdvance: setup.appSettings.autoAdvance,
    hasSaveError: recorder.hasSaveError,
    onAnswered: recorder.record,
    onExit: handleExit,
  }

  switch (setup.training) {
    case 'interval':
      return <PracticeScreen definition={setup.definition} {...commonProps} />
    case 'note':
      return <PracticeScreen definition={setup.definition} {...commonProps} />
    case 'chord':
      return <PracticeScreen definition={setup.definition} {...commonProps} />
    case 'melody':
      return (
        <MelodyPracticeScreen
          // 入り直したときに前の練習の状態を引き継がない
          key={sessionId}
          settings={setup.settings}
          notation={setup.appSettings.notation}
          autoAdvance={setup.appSettings.autoAdvance}
          random={random}
          hasSaveError={recorder.hasSaveError}
          onAnswered={recorder.record}
          // 結果画面に進むかは記録した回答で決める（finishPractice）ため，画面の回答数は使わない
          onExit={handleExit}
        />
      )
  }
}

type StoredAppSettingsScreenProps = {
  readonly onBack: () => void
}

/**
 * アプリの設定を読み込み，変更をその場で保存する（SPEC_01「アプリの設定画面」）．
 * 保存に失敗しても，変更はアプリを閉じるまでの練習・成績の表示に反映する（useStoredSetting）
 */
function StoredAppSettingsScreen({ onBack }: StoredAppSettingsScreenProps) {
  const setting = useStoredSetting(APP_SETTING_KEY, validateAppSettings)
  // 読み込みは IndexedDB から 1 行読むだけで一瞬のため，読み込み中は何も出さない
  if (setting.value === null) return null
  return (
    <AppSettingsScreen
      settings={setting.value}
      hasSaveError={setting.hasSaveError}
      onChange={setting.change}
      onDeleteAllRecords={deleteAllAnswers}
      onBack={onBack}
    />
  )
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

  /** 音名の表記を設定の項目に使うため，アプリの設定を読んでから切り替える */
  function openTrainingSettings(training: Training) {
    void loadAppSettingsOrDefault().then((appSettings) =>
      setScreen({ name: 'trainingSettings', training, notation: appSettings.notation }),
    )
  }

  function retryPractice(training: Training) {
    // iOS はタップの処理の中でないと音声を開始できないため，読み込みより前に呼ぶ．
    // 開始できなくても，練習画面で音を鳴らすタップ（「もう一度聴く」等）で開始し直せるので，そのまま進む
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
          onOpenTrainingSettings={openTrainingSettings}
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
      return (
        <TrainingSettingsScreen
          training={screen.training}
          notation={screen.notation}
          onBack={goHome}
        />
      )
    case 'records':
      return <RecordsScreen onBack={goHome} />
    case 'appSettings':
      return <StoredAppSettingsScreen onBack={goHome} />
  }
}
