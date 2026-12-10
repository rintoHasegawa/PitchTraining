import { INTERVAL_KEYS, INTERVAL_NAMES } from '../../../quiz/music/interval.ts'
import { midiToNoteName } from '../../../quiz/music/note.ts'
import { INTERVAL_RANGES, RANGE_KEYS, RANGE_NAMES } from '../../../quiz/music/range.ts'
import type { RangeKey } from '../../../quiz/music/range.ts'
import {
  INTERVAL_DIRECTIONS,
  INTERVAL_DIRECTION_NAMES,
  MIN_INTERVAL_COUNT,
} from '../../../quiz/interval/settings.ts'
import type { IntervalSettings } from '../../../quiz/interval/settings.ts'
import { CheckboxField, ChoiceField, SettingsFieldList } from './SettingsFields.tsx'

// 鳴らし方は 1 つ以上必要（validateIntervalSettings と同じ下限）
const MIN_DIRECTION_COUNT = 1

const SHOW_NOTE_NAMES_OPTIONS = [true, false] as const

function rangeLabel(range: RangeKey): string {
  const { lowMidi, highMidi } = INTERVAL_RANGES[range]
  return `${RANGE_NAMES[range]}（${midiToNoteName(lowMidi)}〜${midiToNoteName(highMidi)}）`
}

type IntervalSettingsFormProps = {
  readonly settings: IntervalSettings
  readonly onChange: (next: IntervalSettings) => void
}

/** 音程の練習の設定項目（SPEC_02「音程」の「設定項目」） */
export function IntervalSettingsForm({ settings, onChange }: IntervalSettingsFormProps) {
  return (
    <SettingsFieldList>
      <CheckboxField
        legend="出題する音程"
        options={INTERVAL_KEYS}
        selected={settings.intervals}
        optionLabel={(key) => INTERVAL_NAMES[key]}
        minCount={MIN_INTERVAL_COUNT}
        onChange={(intervals) => onChange({ ...settings, intervals })}
      />
      <CheckboxField
        legend="鳴らし方"
        options={INTERVAL_DIRECTIONS}
        selected={settings.directions}
        optionLabel={(direction) => INTERVAL_DIRECTION_NAMES[direction]}
        minCount={MIN_DIRECTION_COUNT}
        onChange={(directions) => onChange({ ...settings, directions })}
      />
      <ChoiceField
        legend="音域"
        options={RANGE_KEYS}
        value={settings.range}
        optionLabel={rangeLabel}
        onChange={(range) => onChange({ ...settings, range })}
      />
      <ChoiceField
        legend="音名の表示（回答後）"
        options={SHOW_NOTE_NAMES_OPTIONS}
        value={settings.showNoteNames}
        optionLabel={(showNoteNames) => (showNoteNames ? '表示する' : '表示しない')}
        onChange={(showNoteNames) => onChange({ ...settings, showNoteNames })}
      />
    </SettingsFieldList>
  )
}
