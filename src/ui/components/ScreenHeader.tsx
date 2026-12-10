import { BackButton } from './BackButton.tsx'

import styles from './ScreenHeader.module.css'

type ScreenHeaderProps = {
  readonly title: string
  readonly onBack: () => void
}

/** ホーム以外の画面の上部（左上に「戻る」，中央に画面名） */
export function ScreenHeader({ title, onBack }: ScreenHeaderProps) {
  return (
    <header className={styles.header}>
      <BackButton onClick={onBack} />
      <h1 className={styles.title}>{title}</h1>
    </header>
  )
}
