// RDP servers open in this computer's RDP client, in a window of their own: FreeRDP 3 on Linux and macOS (xfreerdp3,
// or the SDL client), the Remote Desktop Connection on Windows (mstsc). LinuXterm draws nothing of the desktop itself.
// Nothing secret goes on the command line, where other users of the computer could read it in the process list:
// FreeRDP gets all its arguments, the password included, through stdin (/args-from:stdin, one per line); mstsc asks
// for the password itself.
import type { ServerFields } from '../servers/types'

export type RdpServer = Pick<ServerFields, 'host' | 'port' | 'user' | 'domain' | 'name' | 'fullscreen' | 'clipboard'>

export interface RdpCommand {
  /** the program, as found on the PATH */
  program: string
  args: string[]
  /** what is written to the program's stdin, then closed (the FreeRDP arguments); empty for none */
  stdin: string
}

/** the FreeRDP 3 clients, in order of preference */
export const FREERDP_PROGRAMS = ['xfreerdp3', 'sdl-freerdp3', 'xfreerdp', 'sdl-freerdp'] as const

const CONTROL = /[\x00-\x1f\x7f]/ // eslint-disable-line no-control-regex

/** host:port, with brackets around an IPv6 address */
export function rdpTarget(host: string, port?: number): string {
  if (!host || CONTROL.test(host) || /[\s/\\@]/.test(host)) throw new Error('invalid_server')
  const name = host.includes(':') && !host.startsWith('[') ? `[${host}]` : host
  if (port !== undefined && (!Number.isInteger(port) || port < 1 || port > 65535)) throw new Error('invalid_server')
  return port && port !== 3389 ? `${name}:${port}` : name
}

/** a value placed after a FreeRDP option (/u:, /d:, /title:): one line, without control characters */
function value(text: string | undefined, max: number): string {
  const found = (text ?? '').trim()
  if (found.length > max || CONTROL.test(found)) throw new Error('invalid_server')
  return found
}

/** the arguments FreeRDP 3 reads from stdin, one per line; with parentWindow (an X11 window id), the desktop is drawn
 * inside that window, a tab of LinuXterm, and follows its size */
export function freerdpArgs(server: RdpServer, password?: string, parentWindow?: number): string[] {
  const user = value(server.user, 256)
  const domain = value(server.domain, 64)
  const title = value(server.name, 120)
  // the password is kept as typed (spaces included), but it cannot hold a line break: it would start a new argument
  if (password !== undefined && (password.length > 1024 || /[\r\n\0]/.test(password))) throw new Error('invalid_server')
  return [
    `/v:${rdpTarget(server.host, server.port)}`,
    ...(user ? [`/u:${user}`] : []),
    ...(domain ? [`/d:${domain}`] : []),
    ...(password ? [`/p:${password}`] : []),
    // trust on first use, like SSH host keys: a changed certificate is refused, never accepted silently
    '/cert:tofu',
    ...(parentWindow !== undefined
      ? [`/parent-window:${parentWindow}`, '/dynamic-resolution']
      : [server.fullscreen ? '/f' : '/dynamic-resolution']),
    // the clipboard only when the server allows it: shared, the remote computer can read what is copied here
    server.clipboard === false ? '-clipboard' : '+clipboard',
    '+auto-reconnect',
    '/sound',
    ...(title ? [`/title:${title}`] : []),
  ]
}

/** FreeRDP 3: every argument through stdin */
export function freerdpCommand(
  server: RdpServer,
  program: string,
  password?: string,
  parentWindow?: number,
): RdpCommand {
  if (parentWindow !== undefined && !(Number.isSafeInteger(parentWindow) && parentWindow > 0))
    throw new Error('invalid_server')
  return { program, args: ['/args-from:stdin'], stdin: freerdpArgs(server, password, parentWindow).join('\n') + '\n' }
}

/** Windows' Remote Desktop Connection: it asks for the password and keeps it in the Credential Manager itself */
export function mstscCommand(server: RdpServer): RdpCommand {
  const args = [`/v:${rdpTarget(server.host, server.port)}`, ...(server.fullscreen ? ['/f'] : [])]
  return { program: 'mstsc.exe', args, stdin: '' }
}
