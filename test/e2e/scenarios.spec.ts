// End-to-end scenarios: the contract the interface must keep through the rewrite.
import { expect, test } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'
import { launchLinuXterm, SEED_SERVER, type LinuXtermApp } from './support/app'
import { sshdAvailable } from './support/sshd'
import { LinuXtermUi } from './support/ui'

let linuxterm: LinuXtermApp | undefined

test.afterEach(async () => {
  await linuxterm?.close()
  linuxterm = undefined
})

test('first launch shows the welcome screen and no server', async () => {
  linuxterm = await launchLinuXterm()
  const ui = new LinuXtermUi(linuxterm.page)
  await expect(ui.emptyState()).toBeVisible()
  await expect(ui.emptyState()).toContainText(ui.t('empty.title'))
  await expect(ui.serverRows()).toHaveCount(0)
  await expect(ui.serversHeading()).toHaveText(ui.t('app.servers'))
})

test('a server added with the form appears in the sidebar', async () => {
  linuxterm = await launchLinuXterm()
  const ui = new LinuXtermUi(linuxterm.page)
  await ui.openAddServerForm()
  await ui.fillServerForm({ name: 'Production', host: '10.0.0.5', user: 'deploy' })
  await ui.submitDialog()
  await expect(ui.serverRow('Production')).toBeVisible()
  await expect(ui.serverRow('Production')).toContainText('deploy@10.0.0.5')
  const saved = fs.readdirSync(path.join(linuxterm.temp, 'profile', 'LinuXterm', 'servers'))
  expect(saved).toHaveLength(1)
})

test('the language chosen in the settings applies to the interface', async () => {
  linuxterm = await launchLinuXterm()
  const ui = new LinuXtermUi(linuxterm.page)
  await ui.openSettings()
  await ui.setLanguage('fr')
  await expect(ui.serversHeading()).toHaveText(ui.t('app.servers'))
})

test.describe('with an SSH server', () => {
  test.skip(!sshdAvailable(), 'OpenSSH sshd is not installed')

  test('the explorer lists, creates and shows files of the server', async () => {
    linuxterm = await launchLinuXterm({ ssh: true })
    fs.writeFileSync(path.join(linuxterm.remote, 'notes.txt'), 'hello')
    fs.mkdirSync(path.join(linuxterm.remote, 'logs'))
    const ui = new LinuXtermUi(linuxterm.page)
    await ui.openServer(SEED_SERVER.name)
    await ui.goToPath(linuxterm.remote)
    await expect(ui.fileRow('notes.txt')).toBeVisible()
    await expect(ui.fileRow('logs')).toBeVisible()
    await ui.newFolder('backups')
    await expect(ui.fileRow('backups')).toBeVisible()
    expect(fs.statSync(path.join(linuxterm.remote, 'backups')).isDirectory()).toBe(true)
  })

  test('a file of the server opens in the built-in editor on double-click', async () => {
    linuxterm = await launchLinuXterm({ ssh: true })
    // like a server's readme: no extension, read-only
    fs.writeFileSync(path.join(linuxterm.remote, 'readme'), 'first steps\n')
    fs.chmodSync(path.join(linuxterm.remote, 'readme'), 0o444)
    const ui = new LinuXtermUi(linuxterm.page)
    await ui.openServer(SEED_SERVER.name)
    await ui.goToPath(linuxterm.remote)
    await ui.fileRow('readme').dblclick()
    const editor = linuxterm.page.locator('.editor-panel')
    await expect(editor.locator('.ed-tab.active')).toContainText('readme')
    await expect(editor.locator('.view-lines')).toContainText('first steps')
  })

  test('the Edit with menu offers the built-in editor first', async () => {
    linuxterm = await launchLinuXterm({ ssh: true })
    fs.writeFileSync(path.join(linuxterm.remote, 'notes.txt'), 'hello')
    const ui = new LinuXtermUi(linuxterm.page)
    await ui.openServer(SEED_SERVER.name)
    await ui.goToPath(linuxterm.remote)
    await ui.fileRow('notes.txt').click({ button: 'right' })
    await linuxterm.page.locator('#menu .mi', { hasText: ui.t('ctx.edit_with') }).hover()
    const entries = linuxterm.page.locator('#menu .mi:not(.sub)')
    await expect(entries.filter({ hasText: ui.t('editor.internal') })).toBeVisible()
    await expect(entries.filter({ hasText: ui.t('ctx.default_app') })).toBeVisible()
  })

  test('the connection test of the server form reaches the server', async () => {
    linuxterm = await launchLinuXterm({ ssh: true })
    const ui = new LinuXtermUi(linuxterm.page)
    await ui.serverRow(SEED_SERVER.name).click({ button: 'right' })
    await linuxterm.page.locator('#menu .mi', { hasText: ui.t('srv.edit') }).click()
    const form = ui.dialog()
    await form.locator('.se-test-btn').click()
    // a server seen for the first time: its fingerprint is accepted first
    await linuxterm.page
      .getByRole('dialog', { name: ui.t('bastion.trust_title') })
      .getByRole('button', { name: ui.t('bastion.trust_accept') })
      .click()
    const result = form.locator('.bastion-test-result')
    await expect(result).toHaveClass(/good/, { timeout: 20000 })
  })

  test('the terminal runs commands on the server', async () => {
    linuxterm = await launchLinuXterm({ ssh: true })
    const ui = new LinuXtermUi(linuxterm.page)
    await ui.openServer(SEED_SERVER.name)
    await ui.openTerminal()
    const marker = path.join(linuxterm.remote, 'from-terminal.txt')
    await ui.typeInTerminal(`echo terminal-ok > '${marker}'`)
    await expect
      .poll(() => fs.existsSync(marker) && fs.readFileSync(marker, 'utf8').trim(), { timeout: 15000 })
      .toBe('terminal-ok')
  })

  test('the search of the terminal finds what it displayed', async () => {
    linuxterm = await launchLinuXterm({ ssh: true })
    const ui = new LinuXtermUi(linuxterm.page)
    await ui.openServer(SEED_SERVER.name)
    await ui.openTerminal()
    await ui.typeInTerminal('echo needle-$((40+2))')
    await expect(linuxterm.page.locator('.xterm-rows').first()).toContainText('needle-42')
    await linuxterm.page.keyboard.press(process.platform === 'darwin' ? 'Meta+f' : 'Control+Shift+F')
    const bar = linuxterm.page.locator('.term-search')
    await expect(bar).toBeVisible()
    await bar.locator('input').fill('needle-42')
    // the command typed does not hold it, its output does
    await expect(bar.locator('.term-search-count')).toHaveText('1/1')
    await bar.locator('input').fill('needle-404')
    await expect(bar.locator('.term-search-count')).toHaveText(ui.t('term.search_none'))
    await linuxterm.page.keyboard.press('Escape')
    await expect(bar).toBeHidden()
  })

  test('the log of a terminal opens in the editor and follows the terminal', async () => {
    linuxterm = await launchLinuXterm({ ssh: true })
    const ui = new LinuXtermUi(linuxterm.page)
    await ui.openServer(SEED_SERVER.name)
    await ui.openTerminal()
    await linuxterm.page.getByTestId('term-log').click()
    // not logged yet: logging is offered for this server
    await linuxterm.page
      .getByRole('alertdialog', { name: ui.t('termlog.title') })
      .getByRole('button', { name: ui.t('termlog.enable'), exact: true })
      .click()
    const editor = linuxterm.page.locator('.editor-panel')
    await expect(editor.locator('.ed-tab.active')).toContainText('.log')
    // the terminal keeps the keyboard: what is typed goes to the shell, not to the log
    await expect(linuxterm.page.locator('.xterm-helper-textarea').first()).toBeFocused()
    await linuxterm.page.keyboard.type('echo logged-$((40+2))', { delay: 15 })
    await linuxterm.page.keyboard.press('Enter')
    await expect(editor.locator('.view-lines')).toContainText('logged-42', { timeout: 15000 })
    const folder = path.join(linuxterm.temp, 'profile', 'LinuXterm', 'terminal-logs')
    const files = fs.readdirSync(folder)
    expect(files).toHaveLength(1)
    expect(fs.readFileSync(path.join(folder, String(files[0])), 'utf8')).toMatch(/^logged-42$/m)
    const settings = JSON.parse(
      fs.readFileSync(path.join(linuxterm.temp, 'profile', 'LinuXterm', 'settings.json'), 'utf8'),
    )
    expect(Object.values(settings.serverLaunch)).toEqual([expect.objectContaining({ termLog: true })])
  })

  test('the command palette runs again a command of the history', async () => {
    linuxterm = await launchLinuXterm({ ssh: true })
    const ui = new LinuXtermUi(linuxterm.page)
    await ui.openServer(SEED_SERVER.name)
    await ui.openTerminal()
    await ui.typeInTerminal('echo palette-$((6*7))')
    const rows = linuxterm.page.locator('.xterm-rows').first()
    const shown = async () => ((await rows.innerText()).match(/^palette-42$/gm) ?? []).length
    await expect.poll(shown).toBe(1)
    await linuxterm.page.getByTestId('term-palette').click()
    const palette = linuxterm.page.locator('.term-palette')
    await palette.locator('input').fill('palette')
    await expect(palette.locator('.term-palette-item').first()).toContainText('echo palette-$((6*7))')
    await linuxterm.page.keyboard.press(process.platform === 'darwin' ? 'Meta+Enter' : 'Control+Enter')
    await expect(palette).toBeHidden()
    await expect.poll(shown).toBe(2)
  })

  test('two files of the server are compared side by side', async () => {
    linuxterm = await launchLinuXterm({ ssh: true })
    fs.writeFileSync(path.join(linuxterm.remote, 'a.conf'), 'port=80\nhost=web\n')
    fs.writeFileSync(path.join(linuxterm.remote, 'b.conf'), 'port=8080\nhost=web\n')
    const ui = new LinuXtermUi(linuxterm.page)
    await ui.openServer(SEED_SERVER.name)
    await ui.goToPath(linuxterm.remote)
    await ui.fileRow('a.conf').click()
    await ui.fileRow('b.conf').click({ modifiers: [process.platform === 'darwin' ? 'Meta' : 'Control'] })
    await ui.fileRow('b.conf').click({ button: 'right' })
    await linuxterm.page.locator('#menu .mi', { hasText: ui.t('diff.compare_two') }).click()
    const editor = linuxterm.page.locator('.editor-panel')
    await expect(editor.locator('.ed-tab.active')).toContainText('a.conf ↔ b.conf')
    await expect(editor.locator('.monaco-diff-editor')).toBeVisible()
    // in a narrow window the diff is inline: the deleted lines show in the modified editor as their own .view-lines
    const modified = editor.locator('.monaco-diff-editor .editor.modified .view-lines:not(.line-delete)')
    await expect(modified).toContainText('port=8080')
  })

  test('the health panel says whether the system has updates', async () => {
    linuxterm = await launchLinuXterm({ ssh: true })
    const ui = new LinuXtermUi(linuxterm.page)
    await ui.openServer(SEED_SERVER.name)
    await linuxterm.page.getByTestId('view-button-dashboard').click()
    const card = linuxterm.page.getByTestId('pkg-card')
    await expect(card).toBeVisible()
    // the local test server has apt, dnf, apk or none of them
    const known = card.getByTestId('pkg-summary')
    await expect(known.or(card.getByText(ui.t('pkg.unsupported')))).toBeVisible({ timeout: 60000 })
  })
})
