import { describe, expect, it } from 'vitest'
import { LIMITS, presetOf, TRACKPAD_PRESETS } from './preferences'

describe('trackpad presets', () => {
  it('recognise a sensitivity set by a preset', () => {
    expect(presetOf(TRACKPAD_PRESETS.strong)).toBe('strong')
    expect(presetOf(1.23)).toBeNull()
  })

  it('stay within the sensitivity limits, slowest first', () => {
    const values = Object.values(TRACKPAD_PRESETS)
    expect(values).toEqual([...values].sort((a, b) => a - b))
    values.forEach((value) => expect(value >= LIMITS.sensitivity[0] && value <= LIMITS.sensitivity[1]).toBe(true))
  })
})
