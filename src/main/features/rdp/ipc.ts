// RDP: the server opens in this computer's RDP client (see @shared/rdp/rdp-command): inside a tab of the window on Linux
// with X11 (see ./embed), otherwise in its own window. The password is decrypted here, written to the client's stdin
// and never kept; the interface never sees it.
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fail } from '@shared/errors'
import { FREERDP_PROGRAMS, freerdpCommand, mstscCommand, type RdpCommand } from '@shared/rdp/rdp-command'
import type { StoredServer } from '@shared/servers/types'
import type { AppContext } from '../../core/app-context'
import { handle, listen } from '../../core/ipc'
import * as paths from '../../core/paths'
import { decryptSecret } from '../../core/secrets'
import { canEmbed, EmbeddedDesktops } from './embed'

function executable(file: string): boolean {
  try {
    fs.accessSync(file, fs.constants.X_OK)
    return fs.statSync(file).isFile()
  } catch {
    return false
  }
}

/** the full path of the first program found in the folders of PATH (absolute folders only) */
export function findProgram(names: readonly string[], envPath = process.env.PATH ?? ''): string | null {
  const dirs = envPath.split(path.delimiter).filter(dir => path.isAbsolute(dir))
  for (const name of names)
    for (const dir of dirs) {
      const file = path.join(dir, name)
      if (executable(file)) return file
    }
  return null
}

export function rdpCommand(server: StoredServer, platform: string, parentWindow?: number): RdpCommand {
  if (server.type !== 'rdp') fail('rdp.not_rdp')
  if (platform === 'win32') return mstscCommand(server)
  const program = findProgram(FREERDP_PROGRAMS)
  if (!program) fail('rdp.no_client')
  const password = decryptSecret(server.pass) || undefined
  // without one, FreeRDP asks on a terminal that is not there and waits forever
  if (!password) fail('rdp.no_password')
  try {
    return freerdpCommand(server, program as string, password, parentWindow)
  } catch {
    return fail('rdp.invalid')
  }
}

/** starts the client detached, in its own window: it lives on when LinuXterm quits */
export function launch(command: RdpCommand): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn(command.program, command.args, {
      detached: true,
      stdio: [command.stdin ? 'pipe' : 'ignore', 'ignore', 'ignore'],
      windowsHide: false,
    })
    child.once('error', reject)
    child.once('spawn', () => {
      child.stdin?.on('error', () => undefined)
      child.stdin?.end(command.stdin)
      child.unref()
      resolve()
    })
  })
}

export function registerRdp(ctx: AppContext): void {
  const python = process.platform === 'linux' ? findProgram(['python3']) : null
  const desktops = new EmbeddedDesktops(python ?? 'python3', paths.unpackedResource('rdp-embed.py'), (id, code) =>
    ctx.window.send('rdp:closed', id, code),
  )
  ctx.app.on('before-quit', () => desktops.closeAll())

  handle('rdp:open', async serverId => {
    const server = await ctx.servers.resolve(serverId)
    const win = ctx.window.current
    // the checks first (type, client, password): an error is shown before anything opens
    rdpCommand(server, process.platform)
    if (win && server.type === 'rdp' && !server.fullscreen && canEmbed(python)) {
      const embedded = await desktops.open(win, container => rdpCommand(server, process.platform, container))
      return { embedded }
    }
    await launch(rdpCommand(server, process.platform))
    return { embedded: null }
  })
  handle('rdp:close', async sessionId => desktops.close(sessionId))
  listen('rdp:bounds', (_event, sessionId, bounds) => desktops.bounds(sessionId, bounds))
  listen('rdp:visible', (_event, sessionId, shown) => desktops.visible(sessionId, shown))
}
