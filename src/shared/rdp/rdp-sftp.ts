// An RDP server can open an SFTP tab to the same computer beside the remote desktop (Windows' OpenSSH Server, or
// sshd on Linux with xrdp): the same host, login and password, on the SFTP port. That companion is not saved as a
// server of its own: its id is the RDP server's with a suffix, and its host key is kept on the RDP server (sftpFp).

export const SFTP_SUFFIX = '~sftp'

export const isCompanionId = (id: string): boolean => id.endsWith(SFTP_SUFFIX)
export const companionId = (rdpId: string): string => rdpId + SFTP_SUFFIX
export const rdpIdOf = (id: string): string => id.slice(0, -SFTP_SUFFIX.length)

interface RdpLike {
  id: string
  type?: string
  name: string
  user?: string
  domain?: string
  sftp?: boolean
  sftpPort?: number | ''
}

/** Does this RDP server open SFTP too? (on unless switched off) */
export const opensSftp = (server: RdpLike): boolean => server.type === 'rdp' && server.sftp !== false

/** The fields that turn an RDP server into its SFTP companion. A domain login is DOMAIN\user, as OpenSSH on
 * Windows expects it. */
export function companionFields(server: RdpLike): {
  id: string
  type: 'ssh'
  name: string
  port: number
  user: string
  authMode: 'password'
} {
  const user = server.user ?? ''
  return {
    id: companionId(server.id),
    type: 'ssh',
    name: `${server.name} · SFTP`,
    port: Number(server.sftpPort) || 22,
    user: server.domain && user && !user.includes('\\') && !user.includes('@') ? `${server.domain}\\${user}` : user,
    authMode: 'password',
  }
}
