import { PITCH_CLASSES, formatPitchClass, midiToNoteName } from '../../../quiz/music/note.ts'
import type { NoteNotation } from '../../../quiz/music/note.ts'
import { NOTE_RANGES, RANGE_KEYS, RANGE_NAMES } from '../../../quiz/music/range.ts'
import type { RangeKey } from '../../../quiz/music/range.ts'
import { MIN_PITCH_CLASS_COUNT } from '../../../quiz/note/settings.ts'
import type { NoteSettings } from '../../../quiz/note/settings.ts'
import { CheckboxField, ChoiceField, SettingsFieldList } from './SettingsFields.tsx'

const REFERENCE_OPTIONS = [true, false] as const

function rangeLabel(range: RangeKey): string {
  const { lowMidi, highMidi } = NOTE_RANGES[range]
  return `${RANGE_NAMES[range]}（${midiToNoteName(lowMidi)}〜${midiToNoteName(highMidi)}）`
}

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
        options={REFERENCE_OPTIONS}
        value={settings.hasReference}
        optionLabel={(hasReference) => (hasReference ? 'あり' : 'なし')}
        onChange={(hasReference) => onChange({ ...settings, hasReference })}
      />
      <ChoiceField
        legend="音域"
        options={RANGE_KEYS}
        value={settings.range}
        optionLabel={rangeLabel}
        onChange={(range) => onChange({ ...settings, range })}
      />
    </SettingsFieldList>
  )
}
