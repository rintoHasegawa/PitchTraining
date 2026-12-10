import { PITCH_CLASSES, formatPitchClass } from '../../../quiz/music/note.ts'
import type { NoteNotation } from '../../../quiz/music/note.ts'
import { NOTE_RANGES, RANGE_KEYS } from '../../../quiz/music/range.ts'
import { MIN_PITCH_CLASS_COUNT } from '../../../quiz/note/settings.ts'
import type { NoteSettings } from '../../../quiz/note/settings.ts'
import { BOOLEAN_OPTIONS, formatRangeLabel } from './fieldOptions.ts'
import { CheckboxField, ChoiceField, SettingsFieldList } from './SettingsFields.tsx'

type NoteSettingsFormProps = {
  readonly settings: NoteSettings
  readonly onChange: (next: NoteSettings) => void
  /** 音名の表記（アプリの設定．省略時はドレミ） */
  readonly notation?: NoteNotation
}

/** 単音の音名当ての設定項目（SPEC_02「単音の音名当て」の「設定項目」） */
export function NoteSettingsForm({
  settings,
  onChange,
  notation = 'solfege',
}: NoteSettingsFormProps) {
  return (
    <SettingsFieldList>
      <CheckboxField
        legend="出題する音"
        options={PITCH_CLASSES}
        selected={settings.pitchClasses}
        optionLabel={(pitchClass) => formatPitchClass(pitchClass, notation)}
        minCount={MIN_PITCH_CLASS_COUNT}
        onChange={(pitchClasses) => onChange({ ...settings, pitchClasses })}
      />
      <ChoiceField
        legend="基準音"
        options={BOOLEAN_OPTIONS}
        value={settings.hasReference}
        optionLabel={(hasReference) => (hasReference ? 'あり' : 'なし')}
        onChange={(hasReference) => onChange({ ...settings, hasReference })}
      />
      <ChoiceField
        legend="音域"
        options={RANGE_KEYS}
        value={settings.range}
        optionLabel={(range) => formatRangeLabel(NOTE_RANGES, range)}
        onChange={(range) => onChange({ ...settings, range })}
      />
    </SettingsFieldList>
  )
}
