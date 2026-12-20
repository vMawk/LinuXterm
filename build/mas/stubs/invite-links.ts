// Mac App Store edition: no team invitation links (linuxterm://).

export interface InviteLinks {
  fromArgs(argv: string[]): void
}

export function registerInviteLinks(_deps: unknown): InviteLinks {
  return { fromArgs() {} }
}
