// An RDP server opens in a tab of its own: the remote desktop is drawn in the tab's area when the system allows it
// (Linux with X11), otherwise it opens in its own window and no tab is added.
import type { PublicServer } from '@shared/servers/types'
import { reactive } from 'vue'
import { api } from '../../services/api'
import { toastError } from '../../ui/toast'
import { useTabs } from '../tabs/tabs-store'
import RdpTab from './RdpTab.vue'

export interface RdpState {
  sessionId: string | null
  closed: boolean
}

/** the tabs by session id, for the end of a session */
const open = new Map<string, RdpState>()
let listening = false

function listen(): void {
  if (listening) return
  listening = true
  api.on('rdp:closed', sessionId => {
    const state = open.get(sessionId)
    if (state) state.closed = true
    open.delete(sessionId)
  })
}

export async function openRdp(server: PublicServer): Promise<void> {
  listen()
  try {
    const { embedded } = await api.invoke('rdp:open', server.id)
    if (!embedded) return
    const state = reactive<RdpState>({ sessionId: embedded, closed: false })
    open.set(embedded, state)
    useTabs().add({
      kind: 'rdp',
      name: server.name,
      title: `${server.name} · RDP`,
      icon: 'monitor',
      server,
      view: RdpTab,
      props: { state, server },
      onClose: () => {
        open.delete(embedded)
        void api.invoke('rdp:close', embedded).catch(() => undefined)
      },
    })
  } catch (error) {
    toastError(error)
  }
}
