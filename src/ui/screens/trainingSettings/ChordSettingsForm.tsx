import {
  CHORD_DIRECTIONS,
  CHORD_DIRECTION_NAMES,
  CHORD_INVERSION_MODES,
  CHORD_INVERSION_MODE_NAMES,
  MIN_CHORD_COUNT,
  MIN_DIRECTION_COUNT,
} from '../../../quiz/chord/settings.ts'
import type { ChordSettings } from '../../../quiz/chord/settings.ts'
import { CHORD_KEYS } from '../../../quiz/music/chord.ts'
import { CHORD_ROOT_RANGES, CHORD_ROOT_RANGE_KEYS } from '../../../quiz/music/range.ts'
import { formatChordOption } from '../practice/chordPractice.ts'
import { BOOLEAN_OPTIONS, formatRangeLabel } from './fieldOptions.ts'
import { CheckboxField, ChoiceField, SettingsFieldList } from './SettingsFields.tsx'

type ChordSettingsFormProps = {
  readonly settings: ChordSettings
  readonly onChange: (next: ChordSettings) => void
}

/** 和音の種類の設定項目（SPEC_02「和音の種類」の「設定項目」） */
export function ChordSettingsForm({ settings, onChange }: ChordSettingsFormProps) {
  return (
    <SettingsFieldList>
      <CheckboxField
        legend="出題する和音"
        options={CHORD_KEYS}
        selected={settings.chords}
        optionLabel={formatChordOption}
        minCount={MIN_CHORD_COUNT}
        onChange={(chords) => onChange({ ...settings, chords })}
      />
      <CheckboxField
        legend="鳴らし方"
        options={CHORD_DIRECTIONS}
        selected={settings.directions}
        optionLabel={(direction) => CHORD_DIRECTION_NAMES[direction]}
        minCount={MIN_DIRECTION_COUNT}
        onChange={(directions) => onChange({ ...settings, directions })}
      />
      <ChoiceField
        legend="転回形"
        options={CHORD_INVERSION_MODES}
        value={settings.inversionMode}
        optionLabel={(mode) => CHORD_INVERSION_MODE_NAMES[mode]}
        onChange={(inversionMode) => onChange({ ...settings, inversionMode })}
      />
      <ChoiceField
        legend="根音の音域"
        options={CHORD_ROOT_RANGE_KEYS}
        value={settings.range}
        optionLabel={(range) => formatRangeLabel(CHORD_ROOT_RANGES, range)}
        onChange={(range) => onChange({ ...settings, range })}
      />
      <ChoiceField
        legend="構成音の表示（回答後）"
        options={BOOLEAN_OPTIONS}
        value={settings.showNoteNames}
        optionLabel={(showNoteNames) => (showNoteNames ? '表示する' : '表示しない')}
        onChange={(showNoteNames) => onChange({ ...settings, showNoteNames })}
      />
    </SettingsFieldList>
  )
}
