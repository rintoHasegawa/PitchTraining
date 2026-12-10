import {
  MELODY_KEY_MODES,
  MELODY_KEY_MODE_NAMES,
  MELODY_LEAP_LIMITS,
  MELODY_LEAP_LIMIT_NAMES,
  MELODY_LENGTHS,
  MELODY_RANGES,
  MELODY_RANGE_NAMES,
  MELODY_SCALES,
  MELODY_SCALE_NAMES,
  MELODY_TEMPOS,
  MELODY_TEMPO_NAMES,
} from '../../../quiz/melody/settings.ts'
import type { MelodySettings } from '../../../quiz/melody/settings.ts'
import { ChoiceField, SettingsFieldList } from './SettingsFields.tsx'

const FIRST_NOTE_OPTIONS = [true, false] as const

type MelodySettingsFormProps = {
  readonly settings: MelodySettings
  readonly onChange: (next: MelodySettings) => void
}

/** メロディの聴き取りの設定項目（SPEC_02「メロディの聴き取り」の「設定項目」） */
export function MelodySettingsForm({ settings, onChange }: MelodySettingsFormProps) {
  return (
    <SettingsFieldList>
      <ChoiceField
        legend="音の数"
        options={MELODY_LENGTHS}
        value={settings.length}
        optionLabel={(length) => `${length} 音`}
        onChange={(length) => onChange({ ...settings, length })}
      />
      <ChoiceField
        legend="跳躍の上限"
        options={MELODY_LEAP_LIMITS}
        value={settings.leapLimit}
        optionLabel={(leapLimit) => MELODY_LEAP_LIMIT_NAMES[leapLimit]}
        onChange={(leapLimit) => onChange({ ...settings, leapLimit })}
      />
      <ChoiceField
        legend="速さ"
        options={MELODY_TEMPOS}
        value={settings.tempo}
        optionLabel={(tempo) => MELODY_TEMPO_NAMES[tempo]}
        onChange={(tempo) => onChange({ ...settings, tempo })}
      />
      <ChoiceField
        legend="最初の音を表示"
        options={FIRST_NOTE_OPTIONS}
        value={settings.isFirstNoteShown}
        optionLabel={(isFirstNoteShown) => (isFirstNoteShown ? 'する' : 'しない')}
        onChange={(isFirstNoteShown) => onChange({ ...settings, isFirstNoteShown })}
      />
      <ChoiceField
        legend="音階"
        options={MELODY_SCALES}
        value={settings.scale}
        optionLabel={(scale) => MELODY_SCALE_NAMES[scale]}
        onChange={(scale) => onChange({ ...settings, scale })}
      />
      <ChoiceField
        legend="調"
        options={MELODY_KEY_MODES}
        value={settings.keyMode}
        optionLabel={(keyMode) => MELODY_KEY_MODE_NAMES[keyMode]}
        onChange={(keyMode) => onChange({ ...settings, keyMode })}
      />
      <ChoiceField
        legend="音域"
        options={MELODY_RANGES}
        value={settings.range}
        optionLabel={(range) => MELODY_RANGE_NAMES[range]}
        onChange={(range) => onChange({ ...settings, range })}
      />
    </SettingsFieldList>
  )
}
