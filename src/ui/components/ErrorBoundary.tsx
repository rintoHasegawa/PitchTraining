import { Component } from 'react'
import type { ErrorInfo, ReactNode } from 'react'

import styles from './ErrorBoundary.module.css'

type ErrorBoundaryProps = {
  readonly children: ReactNode
}

type ErrorBoundaryState = {
  readonly hasError: boolean
}

/**
 * 描画中の想定外の例外を受け止め，「再読み込み」ボタンのある画面を出す（error-handling「層ごとの方針」）
 */
// coding-style ではクラスコンポーネントを使わないが，描画中の例外を受け止める仕組み
// （getDerivedStateFromError・componentDidCatch）は React がクラスコンポーネントにしか用意していないため，例外とする
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true }
  }

  componentDidCatch(error: unknown, info: ErrorInfo) {
    // 技術的な内容は画面に出さず，調査用にコンソールへ残す（error-handling「ログ」）
    console.error('想定外の例外が発生しました', error, info.componentStack)
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children
    }
    return (
      <main className={styles.screen} role="alert">
        <p className={styles.message}>問題が発生しました</p>
        <p className={styles.hint}>再読み込みすると続けられます</p>
        <button type="button" className={styles.reloadButton} onClick={() => location.reload()}>
          再読み込み
        </button>
      </main>
    )
  }
}
