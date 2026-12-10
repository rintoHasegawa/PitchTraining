// 練習の設定の項目の部品（SPEC_01「練習の設定画面」）．単音・和音・メロディの設定で共通に使う

import type { ReactNode } from 'react'

import styles from './SettingsFields.module.css'

type SettingsFieldListProps = {
  readonly children: ReactNode
}

/** 設定項目を縦に並べる枠 */
export function SettingsFieldList({ children }: SettingsFieldListProps) {
  return <div className={styles.fieldList}>{children}</div>
}

type CheckboxFieldProps<T extends string | number> = {
  readonly legend: string
  /** 選択肢（この順に並べる．選んだ値もこの順で返す） */
  readonly options: readonly T[]
  readonly selected: readonly T[]
  readonly optionLabel: (option: T) => string
  /** 選べる最小の数．これ以上は外せない（SPEC_01: 出題する種類は 2 つ未満にできない） */
  readonly minCount: number
  readonly onChange: (next: T[]) => void
}

/** 複数選択できる項目（チェックボックス） */
export function CheckboxField<T extends string | number>({
  legend,
  options,
  selected,
  optionLabel,
  minCount,
  onChange,
}: CheckboxFieldProps<T>) {
  const isAtMin = selected.length <= minCount

  function handleToggle(option: T, isChecked: boolean) {
    const next = options.filter((candidate) =>
      candidate === option ? isChecked : selected.includes(candidate),
    )
    if (next.length < minCount) return
    onChange(next)
  }

  return (
    <fieldset className={styles.field}>
      <legend className={styles.legend}>{legend}</legend>
      <div className={styles.checkboxes}>
        {options.map((option) => {
          const isChecked = selected.includes(option)
          return (
            <label key={option} className={styles.checkbox}>
              <input
                type="checkbox"
                className={styles.checkboxInput}
                checked={isChecked}
                // 外すと最小の数を下回る項目は外せないようにする
                disabled={isChecked && isAtMin}
                onChange={(event) => handleToggle(option, event.target.checked)}
              />
              <span>{optionLabel(option)}</span>
            </label>
          )
        })}
      </div>
      {minCount >= 2 && <p className={styles.note}>{minCount} つ以上選んでください</p>}
    </fieldset>
  )
}

type ChoiceFieldProps<T extends string | number | boolean> = {
  readonly legend: string
  readonly options: readonly T[]
  readonly value: T
  readonly optionLabel: (option: T) => string
  readonly onChange: (next: T) => void
}

/** 1 つだけ選ぶ項目（選択式のボタン．選んでいるものを aria-pressed で示す） */
export function ChoiceField<T extends string | number | boolean>({
  legend,
  options,
  value,
  optionLabel,
  onChange,
}: ChoiceFieldProps<T>) {
  return (
    <fieldset className={styles.field}>
      <legend className={styles.legend}>{legend}</legend>
      <div className={styles.choices}>
        {options.map((option) => {
          const isSelected = option === value
          return (
            <button
              key={String(option)}
              type="button"
              className={isSelected ? `${styles.choice} ${styles.choiceSelected}` : styles.choice}
              aria-pressed={isSelected}
              onClick={() => onChange(option)}
            >
              {optionLabel(option)}
            </button>
          )
        })}
      </div>
    </fieldset>
  )
}
