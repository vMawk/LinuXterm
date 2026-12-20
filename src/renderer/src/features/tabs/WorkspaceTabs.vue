<script setup lang="ts">
// The tab strip at the top of the window (#tabs); a middle click closes a tab, a right click offers to duplicate the
// session of a server tab.
import { t } from '../../i18n'
import AppIcon from '../../ui/AppIcon.vue'
import { openMenu, type MenuEntry } from '../../ui/menu/menu'
import { serverHooks } from '../servers/server-hooks'
import { useTabs, type AppTab } from './tabs-store'

const tabs = useTabs()

function tabMenu(event: MouseEvent, tab: AppTab): void {
  const server = tab.server
  const items: MenuEntry[] = [
    ...(server
      ? [{ label: t('srv.duplicate_session'), icon: 'copy', run: () => serverHooks.open(server, { duplicate: true }) }]
      : []),
    { label: t('tab.close'), icon: 'x', run: () => void tabs.close(tab.id) },
  ]
  openMenu(event.clientX, event.clientY, items)
}

function closeOnMiddleClick(event: MouseEvent, id: string): void {
  if (event.button === 1) void tabs.close(id)
}
</script>

<template>
  <div id="tabs">
    <div
      v-for="tab in tabs.tabs"
      :key="tab.id"
      class="tab"
      :class="{ active: tab.id === tabs.activeId }"
      :title="tab.title ?? tab.name"
      @click="tabs.activate(tab.id)"
      @auxclick="closeOnMiddleClick($event, tab.id)"
      @contextmenu.prevent="tabMenu($event, tab)"
    >
      <span style="display: inline-flex"><AppIcon :name="tab.icon" /></span>
      <span class="t">{{ tab.name }}</span>
      <span class="x" @click.stop="tabs.close(tab.id)"><AppIcon name="x" /></span>
    </div>
  </div>
</template>
