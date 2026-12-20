// RDP inside a tab (Linux, X11): resources/rdp-embed.py makes an area in the application window and FreeRDP draws the
// remote desktop into it (/parent-window). The interface tells where the tab's area is and whether it is shown; the
// helper places the area there. Elsewhere (Wayland, Windows, macOS, no python3-xlib) the desktop opens in its own
// window, as before.
import { spawn, spawnSync, type ChildProcess } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import readline from 'node:readline'
import type { BrowserWindow } from 'electron'
import type { RdpCommand } from '@shared/rdp/rdp-command'

export interface EmbedBounds {
  x: number
  y: number
  w: number
  h: number
}

interface Session {
  helper: ChildProcess
  client?: ChildProcess
}

let available: boolean | undefined

/** true when the desktop can be drawn inside the window: an X11 session with python3 and python3-xlib */
export function canEmbed(python: string | null): boolean {
  if (available !== undefined) return available
  const x11 = process.platform === 'linux' && !!process.env.DISPLAY && process.env.XDG_SESSION_TYPE !== 'wayland'
  available =
    x11 && !!python && spawnSync(python, ['-I', '-c', 'import Xlib.display'], { stdio: 'ignore' }).status === 0
  return available
}

/** the X11 id of the window (getNativeWindowHandle: an XID, little-endian, 4 or 8 bytes) */
export function windowXid(win: BrowserWindow): number {
  const handle = win.getNativeWindowHandle()
  return handle.length >= 8 ? Number(handle.readBigUInt64LE(0)) : handle.readUInt32LE(0)
}

const clamp = (value: unknown): number => Math.max(0, Math.min(32767, Math.round(Number(value) || 0)))

export class EmbeddedDesktops {
  private readonly sessions = new Map<string, Session>()

  constructor(
    private readonly python: string,
    private readonly script: string,
    private readonly onClosed: (sessionId: string, code: number | null) => void,
  ) {}

  /** starts the helper in the window, then the client in the helper's area; resolves with the session id */
  async open(win: BrowserWindow, command: (container: number) => RdpCommand): Promise<string> {
    const id = randomUUID()
    const helper = spawn(this.python, ['-I', this.script, String(windowXid(win))], {
      stdio: ['pipe', 'pipe', 'ignore'],
    })
    const session: Session = { helper }
    this.sessions.set(id, session)
    helper.stdin?.on('error', () => undefined)
    helper.once('exit', () => this.close(id))
    try {
      const container = await new Promise<number>((resolve, reject) => {
        if (!helper.stdout) throw new Error('rdp.embed_failed')
        const lines = readline.createInterface({ input: helper.stdout })
        const timer = setTimeout(() => reject(new Error('rdp.embed_failed')), 5000)
        helper.once('error', reject)
        helper.once('exit', () => reject(new Error('rdp.embed_failed')))
        lines.once('line', line => {
          clearTimeout(timer)
          const parsed = Number((JSON.parse(line) as { container?: unknown }).container)
          if (Number.isSafeInteger(parsed) && parsed > 0) resolve(parsed)
          else reject(new Error('rdp.embed_failed'))
        })
      })
      const rdp = command(container)
      const client = spawn(rdp.program, rdp.args, { stdio: ['pipe', 'ignore', 'ignore'] })
      session.client = client
      client.stdin?.on('error', () => undefined)
      client.stdin?.end(rdp.stdin)
      client.once('exit', code => {
        this.onClosed(id, code)
        this.close(id)
      })
      client.once('error', () => {
        this.onClosed(id, null)
        this.close(id)
      })
      return id
    } catch (error) {
      this.close(id)
      throw error
    }
  }

  private send(id: string, message: object): void {
    const stdin = this.sessions.get(id)?.helper.stdin
    if (stdin && !stdin.destroyed) stdin.write(JSON.stringify(message) + '\n')
  }

  bounds(id: string, bounds: EmbedBounds): void {
    this.send(id, { op: 'bounds', x: clamp(bounds.x), y: clamp(bounds.y), w: clamp(bounds.w), h: clamp(bounds.h) })
  }

  visible(id: string, shown: boolean): void {
    this.send(id, { op: shown ? 'show' : 'hide' })
  }

  /** ends the session: the client, then the helper (its area goes with it) */
  close(id: string): void {
    const session = this.sessions.get(id)
    if (!session) return
    this.sessions.delete(id)
    if (session.client && session.client.exitCode === null) session.client.kill()
    session.helper.stdin?.end()
    setTimeout(() => {
      if (session.helper.exitCode === null) session.helper.kill()
    }, 2000).unref()
  }

  closeAll(): void {
    for (const id of [...this.sessions.keys()]) this.close(id)
  }
}
