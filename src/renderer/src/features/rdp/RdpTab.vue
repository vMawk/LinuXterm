<script setup lang="ts">
// The tab of a remote desktop: FreeRDP draws into a native area that the main process lays over this element. The
// area follows the element's place and size, and hides while the tab is in the background or a dialog or menu is open
// (a native area is always above the page).
import type { PublicServer } from '@shared/servers/types'
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { t } from '../../i18n'
import { api } from '../../services/api'
import AppIcon from '../../ui/AppIcon.vue'
import { dialogStack } from '../../ui/dialogs/dialogs'
import { menuState } from '../../ui/menu/menu'
import { openRdp, type RdpState } from './open-rdp'

const props = defineProps<{ state: RdpState; server: PublicServer; active?: boolean; tabId?: string }>()
const area = ref<HTMLElement>()

const shown = computed(
  () => !!props.active && !props.state.closed && !!props.state.sessionId && !dialogStack.length && !menuState.open,
)

function report(): void {
  const id = props.state.sessionId
  const element = area.value
  if (!id || !element || props.state.closed) return
  const box = element.getBoundingClientRect()
  if (!box.width || !box.height) return
  const scale = window.devicePixelRatio || 1
  api.send('rdp:bounds', id, { x: box.left * scale, y: box.top * scale, w: box.width * scale, h: box.height * scale })
}

watch(
  shown,
  value => {
    if (!props.state.sessionId) return
    if (value) report()
    api.send('rdp:visible', props.state.sessionId, value)
  },
  { flush: 'post' },
)

let observer: ResizeObserver | undefined
onMounted(() => {
  observer = new ResizeObserver(() => report())
  if (area.value) observer.observe(area.value)
  window.addEventListener('resize', report)
  report()
  if (shown.value && props.state.sessionId) api.send('rdp:visible', props.state.sessionId, true)
})
onBeforeUnmount(() => {
  observer?.disconnect()
  window.removeEventListener('resize', report)
})
</script>

<template>
  <div class="pane rdp-tab">
    <div ref="area" class="rdp-area">
      <div v-if="state.closed" class="rdp-note">
        <AppIcon name="monitor" />
        <p>{{ t('rdp.closed') }}</p>
        <button class="primary" @click="openRdp(server)">{{ t('rdp.reconnect') }}</button>
      </div>
      <div v-else class="rdp-note">
        <span class="server-spinner" />
        <p class="dim">{{ t('rdp.connecting', { name: server.name }) }}</p>
      </div>
    </div>
  </div>
</template>
