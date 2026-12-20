import { describe, it } from 'vitest'
import assert from 'node:assert'
import { freerdpArgs, freerdpCommand, mstscCommand, rdpTarget } from '../../../src/shared/rdp/rdp-command'
import { companionFields, isCompanionId, opensSftp, rdpIdOf } from '../../../src/shared/rdp/rdp-sftp'
import { storageFields } from '../../../src/shared/servers/server-type'

const server = { host: 'pc.local', port: 3389, user: 'mark', domain: 'WG', name: 'Werk-pc', fullscreen: false }

describe('RDP command', () => {
  it('leaves the default port out and brackets an IPv6 address', () => {
    assert.strictEqual(rdpTarget('pc.local', 3389), 'pc.local')
    assert.strictEqual(rdpTarget('pc.local', 3390), 'pc.local:3390')
    assert.strictEqual(rdpTarget('fe80::1', 3390), '[fe80::1]:3390')
  })

  it('refuses a host that could carry another argument', () => {
    for (const host of ['', 'pc local', 'pc\n/p:x', 'user@pc', 'a/b', 'a\\b'])
      assert.throws(() => rdpTarget(host, 3389), /invalid_server/, host)
    assert.throws(() => rdpTarget('pc', 70000), /invalid_server/)
  })

  it('passes every argument, the password included, through stdin and nothing on the command line', () => {
    const command = freerdpCommand(server, '/usr/bin/xfreerdp3', 'geheim met spatie')
    assert.deepStrictEqual(command.args, ['/args-from:stdin'])
    assert.ok(!command.args.join(' ').includes('geheim'))
    const lines = command.stdin.trimEnd().split('\n')
    assert.deepStrictEqual(lines.slice(0, 5), ['/v:pc.local', '/u:mark', '/d:WG', '/p:geheim met spatie', '/cert:tofu'])
    assert.ok(lines.includes('/title:Werk-pc') && lines.includes('/dynamic-resolution'))
  })

  it('opens full screen when asked, and leaves out what is empty', () => {
    const lines = freerdpArgs({ host: 'pc', port: 3389, name: '', fullscreen: true })
    assert.ok(lines.includes('/f') && !lines.includes('/dynamic-resolution'))
    assert.ok(!lines.some(line => /^\/(u|d|p|title):/.test(line)))
  })

  it('draws inside the tab of the window it is given, at the size of the tab', () => {
    const args = freerdpArgs({ name: 'PC', host: 'pc.local', port: 3389, user: 'me', fullscreen: true }, 'pw', 81788931)
    assert.ok(args.includes('/parent-window:81788931'))
    assert.ok(args.includes('/dynamic-resolution'))
    assert.ok(!args.includes('/f'))
    assert.throws(() => freerdpCommand({ name: 'PC', host: 'pc.local', port: 3389 }, 'xfreerdp3', undefined, -1))
  })

  it('shares the clipboard unless the server turns it off', () => {
    const base = { name: 'PC', host: 'pc.local', port: 3389 }
    assert.ok(freerdpArgs(base).includes('+clipboard'))
    assert.ok(freerdpArgs({ ...base, clipboard: false }).includes('-clipboard'))
    assert.ok(!freerdpArgs({ ...base, clipboard: false }).includes('+clipboard'))
  })

  it('refuses a password or user with a line break, which would start another argument', () => {
    assert.throws(() => freerdpArgs(server, 'a\n/drive:home,/'), /invalid_server/)
    assert.throws(() => freerdpArgs({ ...server, user: 'mark\n/drive:x,/' }), /invalid_server/)
  })

  it('lets Remote Desktop Connection ask for the password on Windows', () => {
    assert.deepStrictEqual(mstscCommand({ ...server, fullscreen: true }), {
      program: 'mstsc.exe',
      args: ['/v:pc.local', '/f'],
      stdin: '',
    })
  })

  it('checks the fields of a saved RDP server', () => {
    assert.deepStrictEqual(storageFields({ type: 'rdp', host: ' pc.local ', domain: 'WG', fullscreen: 1 }), {
      type: 'rdp',
      host: 'pc.local',
      port: 3389,
      domain: 'WG',
      fullscreen: true,
      clipboard: true,
      sftp: true,
      sftpPort: 22,
    })
    const noSftp = storageFields({ type: 'rdp', host: 'pc', sftp: false, sftpPort: 2222 })
    assert.strictEqual(noSftp?.sftp, false)
    assert.strictEqual(noSftp?.sftpPort, '')
    assert.throws(() => storageFields({ type: 'rdp', host: 'pc', domain: 'W G' }), /invalid_server/)
    assert.throws(() => storageFields({ type: 'rdp', host: 'pc', sftpPort: 99999 }), /invalid_server/)
  })
})

describe('SFTP beside RDP', () => {
  const rdp = { id: 'abc', type: 'rdp', name: 'Werk-pc', user: 'mark', domain: 'WG', sftpPort: 2222 as number | '' }

  it('opens SFTP unless switched off', () => {
    assert.ok(opensSftp(rdp))
    assert.ok(!opensSftp({ ...rdp, sftp: false }))
    assert.ok(!opensSftp({ ...rdp, type: 'ssh' }))
  })

  it('logs in as DOMAIN\\user on the SFTP port, under its own id', () => {
    assert.deepStrictEqual(companionFields(rdp), {
      id: 'abc~sftp',
      type: 'ssh',
      name: 'Werk-pc · SFTP',
      port: 2222,
      user: 'WG\\mark',
      authMode: 'password',
    })
    assert.strictEqual(companionFields({ ...rdp, domain: '', sftpPort: '' }).port, 22)
    assert.strictEqual(companionFields({ ...rdp, user: 'mark@wg.local' }).user, 'mark@wg.local')
    assert.ok(isCompanionId('abc~sftp') && rdpIdOf('abc~sftp') === 'abc')
  })
})
