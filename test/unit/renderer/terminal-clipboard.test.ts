import { assert, it, vi } from 'vitest'

vi.mock('../../../src/renderer/src/features/shortcuts/keyboard', () => ({ isMac: false }))

const { isCopyKey } = await import('../../../src/renderer/src/features/terminal/terminal-clipboard')

const key = (k: string, mods: Partial<KeyboardEvent> = {}) => ({
  type: 'keydown',
  key: k,
  ctrlKey: false,
  shiftKey: false,
  altKey: false,
  metaKey: false,
  ...mods,
})

it('copies with Ctrl+Shift+C and Ctrl+Insert, the Linux terminal keys', () => {
  assert.ok(isCopyKey(key('C', { ctrlKey: true, shiftKey: true })))
  assert.ok(isCopyKey(key('Insert', { ctrlKey: true })))
})

it('leaves Ctrl+C to the shell, where it stops the running program', () => {
  assert.notOk(isCopyKey(key('c', { ctrlKey: true })))
  assert.notOk(isCopyKey(key('c', { ctrlKey: true, shiftKey: true, altKey: true })))
  assert.notOk(isCopyKey(key('C', { ctrlKey: true, shiftKey: true, type: 'keyup' })))
})

it('leaves the keys alone on macOS, where ⌘C already copies', () => {
  assert.notOk(isCopyKey(key('C', { ctrlKey: true, shiftKey: true }), true))
})
