import { render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'

import { ErrorBoundary } from './ErrorBoundary.tsx'

function Broken(): never {
  throw new Error('内部の技術的なメッセージ')
}

beforeEach(() => {
  // React と ErrorBoundary が出す console.error をテストの出力に混ぜない
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
})

afterEach(() => {
  vi.mocked(console.error).mockRestore()
})

describe('ErrorBoundary', () => {
  test('例外が無いときは中身をそのまま表示する', () => {
    render(
      <ErrorBoundary>
        <p>練習の画面</p>
      </ErrorBoundary>,
    )
    expect(screen.getByText('練習の画面')).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  test('描画中に例外が起きたら「再読み込み」ボタンのある画面を出す', () => {
    render(
      <ErrorBoundary>
        <Broken />
      </ErrorBoundary>,
    )
    const alert = screen.getByRole('alert')
    expect(alert).toHaveTextContent('問題が発生しました')
    expect(alert).toHaveTextContent('再読み込みすると続けられます')
    expect(screen.getByRole('button', { name: '再読み込み' })).toBeInTheDocument()
  })

  test('例外の技術的な内容は画面に出さない', () => {
    render(
      <ErrorBoundary>
        <Broken />
      </ErrorBoundary>,
    )
    expect(screen.queryByText(/内部の技術的なメッセージ/)).not.toBeInTheDocument()
    expect(screen.getByRole('alert')).not.toHaveTextContent(/Error|at /)
  })
})
