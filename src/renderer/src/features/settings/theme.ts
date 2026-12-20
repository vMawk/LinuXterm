// Themes: their two colors (the swatch of the menu) and their application to the page.
import type { ThemeId } from '@shared/settings/types'

export const THEMES: Record<ThemeId, readonly [string, string]> = {
  dark: ['#03c04e', '#0e0e10'],
  light: ['#02a443', '#ffffff'],
  system: ['#ffffff', '#0e0e10'],
}

export const THEME_IDS = Object.keys(THEMES) as ThemeId[]

const darkScheme = matchMedia('(prefers-color-scheme: dark)')

/** The theme the page shows: 'system' follows the system's light or dark mode. */
export const shownTheme = (theme: string): string => {
  // themes of earlier versions (dracula, nebula…) show the dark theme
  if (theme !== 'system') return theme in THEMES ? theme : 'dark'
  return darkScheme.matches ? 'dark' : 'light'
}

export function applyTheme(theme: string): void {
  document.documentElement.dataset.theme = shownTheme(theme)
}

/** Calls back when the system switches between light and dark. */
export function onSystemSchemeChange(callback: () => void): void {
  darkScheme.addEventListener('change', callback)
}

/** The colors of the terminal, read from the theme's CSS variables. */
export function terminalColors(): {
  background: string
  foreground: string
  cursor: string
  selectionBackground: string
} {
  const style = getComputedStyle(document.documentElement)
  const read = (name: string) => style.getPropertyValue(name).trim()
  return {
    background: read('--term-bg'),
    foreground: read('--term-fg'),
    cursor: read('--accent'),
    selectionBackground: read('--sel'),
  }
}
