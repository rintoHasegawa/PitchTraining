import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, test, vi } from 'vitest'

import { BackButton } from './BackButton.tsx'
import { ScreenHeader } from './ScreenHeader.tsx'

describe('BackButton', () => {
  test('「戻る」を押すと戻る処理を呼ぶ', async () => {
    const user = userEvent.setup()
    const onClick = vi.fn()
    render(<BackButton onClick={onClick} />)
    await user.click(screen.getByRole('button', { name: '戻る' }))
    expect(onClick).toHaveBeenCalled()
  })
})

describe('ScreenHeader', () => {
  test('画面名を見出しに出し，「戻る」で戻れる', async () => {
    const user = userEvent.setup()
    const onBack = vi.fn()
    render(<ScreenHeader title="成績" onBack={onBack} />)
    expect(screen.getByRole('heading', { level: 1, name: '成績' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: '戻る' }))
    expect(onBack).toHaveBeenCalled()
  })
})
