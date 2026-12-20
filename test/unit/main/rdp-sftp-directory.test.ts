import { describe, it } from 'vitest'
import assert from 'node:assert'
import { ServerDirectory } from '../../../src/main/core/server-directory'

function directory(servers: any[]): ServerDirectory {
  const found = new ServerDirectory({ servers } as any, (key: string) => key)
  found.extension = { servers: () => [], owns: () => false } as any
  return found
}

describe('the SFTP tab of an RDP server', () => {
  const saved = () => ({
    id: 'pc',
    type: 'rdp',
    name: 'Werk-pc',
    host: '192.168.10.25',
    port: 3389,
    user: 'mark',
    pass: 'encrypted',
    fullscreen: true,
    sftpPort: 22,
  })

  it('is an SSH server to the same host and login, on the SFTP port', async () => {
    const server = await directory([saved()]).resolve('pc~sftp')
    assert.strictEqual(server.type, 'ssh')
    assert.strictEqual(server.host, '192.168.10.25')
    assert.strictEqual(server.port, 22)
    assert.strictEqual(server.user, 'mark')
    assert.strictEqual(server.pass, 'encrypted')
    assert.strictEqual(server.fullscreen, undefined)
  })

  it('keeps its host key with the RDP server, apart from anything else', async () => {
    const rdp: any = saved()
    const servers = directory([rdp])
    const first = await servers.resolve('pc~sftp')
    assert.strictEqual(first.fp, undefined)
    first.fp = 'SHA256:abc'
    assert.strictEqual(rdp.sftpFp, 'SHA256:abc')
    assert.strictEqual(rdp.fp, undefined)
    assert.strictEqual((await servers.resolve('pc~sftp')).fp, 'SHA256:abc')
  })

  it('does not exist when SFTP is off or the server is not RDP', () => {
    assert.throws(() => directory([{ ...saved(), sftp: false }]).find('pc~sftp'), /err.server_not_found/)
    assert.throws(() => directory([{ ...saved(), type: 'ssh' }]).find('pc~sftp'), /err.server_not_found/)
    assert.throws(() => directory([]).find('pc~sftp'), /err.server_not_found/)
  })
})
