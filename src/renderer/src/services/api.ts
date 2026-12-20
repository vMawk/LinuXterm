// The main process, as the interface reaches it: the typed window.api of the preload.
import type { LinuXtermApi } from '@shared/ipc/api'

export const api: LinuXtermApi = window.api

export const isMac = api.platform === 'darwin'
export const isWindows = api.platform === 'win32'
