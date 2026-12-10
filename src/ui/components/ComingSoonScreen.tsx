import { ScreenHeader } from './ScreenHeader.tsx'

import styles from './ComingSoonScreen.module.css'

type ComingSoonScreenProps = {
  readonly title: string
  readonly onBack: () => void
}

/** まだ作っていない画面の仮の表示（画面遷移だけ先に用意するため） */
export function ComingSoonScreen({ title, onBack }: ComingSoonScreenProps) {
  return (
    <main className={styles.screen}>
      <ScreenHeader title={title} onBack={onBack} />
      <p className={styles.message}>準備中</p>
    </main>
  )
}
