import { render, screen } from '@testing-library/react'
import { expect, test } from 'vitest'
import { App } from './App.tsx'

test('アプリ名が表示される', () => {
  render(<App />)
  expect(screen.getByRole('heading', { name: 'PitchTraining' })).toBeInTheDocument()
})
