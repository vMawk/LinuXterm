// The clipboard of a terminal pane, the way Linux terminals and MobaXterm work: Ctrl+C stays "stop the program", so
// Ctrl+Shift+C (or Ctrl+Insert) copies the selection, selecting text copies it as well, and a right-click pastes.
// On macOS ⌘C / ⌘V already copy and paste: only the selection and the right-click are handled there.
import type { Terminal } from '@xterm/xterm'
import { isMac } from '../shortcuts/keyboard'

const copy = (text: string): void => {
  if (text) navigator.clipboard.writeText(text).catch(() => {})
}

/** true for the keys that copy the selection: Ctrl+Shift+C and Ctrl+Insert (not on macOS) */
export function isCopyKey(
  event: Pick<KeyboardEvent, 'type' | 'key' | 'ctrlKey' | 'shiftKey' | 'altKey' | 'metaKey'>,
  mac = isMac,
): boolean {
  if (mac || event.type !== 'keydown' || event.altKey || event.metaKey || !event.ctrlKey) return false
  const key = event.key.toLowerCase()
  return (event.shiftKey && key === 'c') || (!event.shiftKey && key === 'insert')
}

/** wires the clipboard of a terminal opened in `element`; returns what undoes it */
export function attachClipboard(term: Terminal, element: HTMLElement): () => void {
  term.attachCustomKeyEventHandler(event => {
    if (!isCopyKey(event)) return true
    copy(term.getSelection())
    // the key is used here: the shell does not receive it
    event.preventDefault()
    return false
  })
  // selecting with the mouse copies, once the left button is released (not at every step of the drag, and not on the
  // right-click that pastes: it would put the selection back on the clipboard first)
  const released = (event: MouseEvent): void => {
    if (event.button === 0 && term.hasSelection()) copy(term.getSelection())
  }
  // right-click pastes, as in MobaXterm and PuTTY
  const rightClick = (event: MouseEvent): void => {
    event.preventDefault()
    navigator.clipboard
      .readText()
      .then(text => text && term.paste(text))
      .catch(() => {})
  }
  element.addEventListener('mouseup', released)
  element.addEventListener('contextmenu', rightClick)
  return () => {
    element.removeEventListener('mouseup', released)
    element.removeEventListener('contextmenu', rightClick)
  }
}
