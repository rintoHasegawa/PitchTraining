import { render, screen } from '@testing-library/react'
import { describe, expect, test } from 'vitest'

import { ErrorNotice } from './ErrorNotice.tsx'

describe('ErrorNotice', () => {
  test('何が起きたかと，すべきことを知らせる', () => {
    render(
      <ErrorNotice message="記録を保存できませんでした" hint="アプリを再読み込みしてください" />,
    )
    const alert = screen.getByRole('alert')
    expect(alert).toHaveTextContent('記録を保存できませんでした')
    expect(alert).toHaveTextContent('アプリを再読み込みしてください')
  })

  test('すべきことを省いたときは何が起きたかだけを出す', () => {
    render(<ErrorNotice message="記録を保存できませんでした" />)
    expect(screen.getByRole('alert')).toHaveTextContent(/^記録を保存できませんでした$/)
  })
})
