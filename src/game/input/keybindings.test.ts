import { describe, expect, it } from 'vitest'
import { bind, commandOf, DEFAULT_BINDINGS, keyLabel, parseBindings } from './keybindings'

const defaults = DEFAULT_BINDINGS.mouse

describe('keybindings', () => {
  it('falls back to the defaults for anything unreadable', () => {
    expect(parseBindings('not json', defaults)).toEqual(defaults)
    expect(parseBindings(JSON.stringify({ jump: ['KeyX', 'Escape'], fire: 'Mouse2' }), defaults)).toMatchObject({ jump: ['KeyX', ''], fire: defaults.fire })
  })

  it('moves a code from one command to another', () => {
    const bindings = bind(defaults, 'jump', 1, 'KeyW')
    expect(bindings.jump).toEqual(['Space', 'KeyW'])
    expect(bindings.forward).toEqual(['', 'ArrowUp'])
    expect(commandOf(bindings, 'KeyW')).toBe('jump')
  })

  it('binds mouse buttons and refuses Escape', () => {
    expect(bind(defaults, 'fire', 1, 'Mouse2').fire).toEqual(['Mouse0', 'Mouse2'])
    expect(commandOf(bind(defaults, 'fire', 1, 'Mouse2'), 'KeyJ')).toBeUndefined()
    expect(bind(defaults, 'fire', 1, 'Escape')).toBe(defaults)
  })

  it('gives every profile a key to fire with', () => {
    Object.values(DEFAULT_BINDINGS).forEach((bindings) => expect(bindings.fire).toContain('KeyJ'))
  })

  it('labels keys readably', () => {
    expect(keyLabel('KeyW')).toBe('W')
    expect(keyLabel('ShiftLeft')).toBe('Shift Left')
    expect(keyLabel('KeyW', new Map([['KeyW', 'z']]))).toBe('Z')
  })
})
