import { describe, expect, test } from 'vitest'
import { TRAININGS, isTraining } from './record.ts'

describe('isTraining', () => {
  test.each(TRAININGS)('練習の種類 %s は true', (training) => {
    expect(isTraining(training)).toBe(true)
  })

  test.each(['rhythm', '', 'Interval', null, undefined, 0])(
    '練習の種類でない値（%s）は false',
    (value) => {
      expect(isTraining(value)).toBe(false)
    },
  )
})
