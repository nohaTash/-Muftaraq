import { expect, test } from '@playwright/test'
import { readFileSync } from 'node:fs'
import type { KnowledgeIndex, SavedItem } from '../../src/types/knowledge'

test.use({ locale: 'en-US' })

const index: KnowledgeIndex = JSON.parse(readFileSync('public/knowledge/index.json', 'utf8'))
const passage = index.passages.find((item) => item.id === index.relations[0].b)!
const { contentId, versionId } = passage
const fixtureNote: SavedItem = { id: 'sprint02-note', kind: 'idea', contentId, versionId, mediaId: `MA-${contentId}`,
  passageId: passage.id, startMs: passage.startMs, endMs: passage.endMs, captureMs: passage.startMs + 123,
  quote: null, note: 'A standalone note', dedupeKey: 'sprint02-fixture', sessionId: null,
  createdAt: '2026-12-11T12:00:00Z', updatedAt: '2026-12-11T12:00:00Z' }
const knowledgeRepo = '/src/services/repositories/knowledgeRepository.ts'

test('standalone editing preserves source and draft through failure, and changes reach the library', async ({ page }) => {
  await page.goto('/app/knowledge?tab=library')
  await page.evaluate(async ({ path, item }) => (await import(path)).knowledgeRepository.save(item), { path: knowledgeRepo, item: fixtureNote })
  const card = page.locator('article[data-kind="idea"]')
  await card.getByRole('button', { name: 'Edit note' }).click()
  const input = card.getByRole('textbox', { name: 'Your note' })
  await expect(input).toBeFocused()
  await input.fill('   ')
  await expect(card.getByRole('button', { name: 'Save note' })).toBeDisabled()
  await card.getByRole('button', { name: 'Cancel' }).click()
  await expect(card).toContainText(fixtureNote.note)
  await card.getByRole('button', { name: 'Edit note' }).click()
  await input.fill('Revised standalone note')
  await page.evaluate(() => {
    const put = IDBObjectStore.prototype.put
    IDBObjectStore.prototype.put = function (...args) {
      if (this.name === 'savedItems') {
        IDBObjectStore.prototype.put = put
        throw new DOMException('Fixture write failure', 'QuotaExceededError')
      }
      return put.apply(this, args)
    }
  })
  await card.getByRole('button', { name: 'Save note' }).click()
  await expect(card.getByRole('status')).toContainText('The change couldn’t be saved')
  await expect(input).toHaveValue('Revised standalone note')
  await card.getByRole('button', { name: 'Save note' }).click()
  await expect(card.getByRole('status')).toHaveText('Note updated.')
  const [saved] = await page.evaluate(async (path) => (await import(path)).knowledgeRepository.listSaved(), knowledgeRepo)
  expect(saved).toEqual({ ...fixtureNote, note: 'Revised standalone note', updatedAt: expect.any(String) })
  expect(saved.updatedAt > fixtureNote.updatedAt).toBe(true)
  await page.reload()
  await expect(card).toContainText('Revised standalone note')
})

test('the empty library recommends eligible listening and isolates a failed discovery read', async ({ page }) => {
  await page.goto('/app/knowledge?tab=library')
  await expect(page.getByText('Your knowledge starts with the first idea you save')).toBeVisible()
  await page.evaluate(async ({ contentId, versionId, startMs, endMs, path }) => {
    const { listeningRepository } = await import(path)
    const now = new Date().toISOString()
    await listeningRepository.saveSession({ id: 'heard-fixture', contentId, versionId, startedAt: now, mode: 'free', completedAt: null })
    await listeningRepository.addInterval({ sessionId: 'heard-fixture', contentId, versionId, mediaId: `MA-${contentId}`,
      startMs, endMs, wallMs: endMs - startMs, recordedAt: now })
  }, { ...passage, path: '/src/services/repositories/listeningRepository.ts' })
  await page.addInitScript(() => {
    const getAll = IDBObjectStore.prototype.getAll
    IDBObjectStore.prototype.getAll = function (...args) {
      if (this.name === 'discoveries') throw new DOMException('Fixture read failure', 'UnknownError')
      return getAll.apply(this, args)
    }
  })
  await page.reload()
  const library = page.getByRole('tabpanel', { name: 'My Library' })
  await expect(library).toContainText('Some personal data could not be read.')
  await expect(library.getByRole('heading', { name: 'Your next knowledge step' })).toBeVisible()
  await expect(library).toContainText('Because you heard in')
  await expect(library.locator('article[data-kind]')).toHaveCount(0)
})

test('all four tabs, map controls and focus work across desktop, tablet and mobile', async ({ page }, info) => {
  test.setTimeout(85000)
  await page.goto('/app/knowledge')
  await page.evaluate(async ({ path, item }) => (await import(path)).knowledgeRepository.save(item), { path: knowledgeRepo, item: fixtureNote })
  for (const [layout, width, height] of [['desktop', 1280, 800], ['tablet', 768, 850], ['mobile', 360, 780]] as const) {
    await page.setViewportSize({ width, height })
    if (layout === 'tablet') await page.getByRole('button', { name: 'Toggle appearance' }).click()
    if (layout === 'mobile') await page.getByRole('button', { name: 'التبديل إلى العربية' }).click()
    await expect(page.locator('html')).toHaveAttribute('dir', layout === 'mobile' ? 'rtl' : 'ltr')
    await expect(page.locator('html')).toHaveAttribute('data-theme', layout === 'desktop' ? 'light' : 'dark')
    const tabs = page.getByRole('tab')
    await expect(tabs).toHaveCount(4)
    for (let i = 0; i < 4; i++) {
      await tabs.nth(i).click()
      const panel = page.getByRole('tabpanel')
      await expect(panel).toBeVisible()
      if (i === 0) {
        for (const mode of [0, 1, 2]) {
          const radio = panel.getByRole('radio').nth(mode)
          await radio.press('Space')
          await expect(radio).toBeChecked()
        }
        const edges = panel.locator('svg path[role="button"]')
        await expect(edges).toHaveCount(5)
        await edges.first().focus()
        await edges.first().press(layout === 'mobile' ? 'ArrowLeft' : 'ArrowRight')
        await expect(edges.nth(1)).toBeFocused()
        await edges.nth(1).press('Enter')
        await expect(edges.nth(1)).toHaveAttribute('aria-pressed', 'true')
        await tabs.first().focus()
        await page.evaluate(() => scrollTo(0, 0))
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
      const contrast = await tabs.nth(i).evaluate((element) => {
        const canvas = document.createElement('canvas')
        canvas.width = canvas.height = 1
        const context = canvas.getContext('2d')!
        const layers = []
        for (let layer: Element | null = element; layer; layer = layer.parentElement) layers.unshift(getComputedStyle(layer).backgroundColor)
        for (const color of ['white', ...layers]) { context.fillStyle = color; context.fillRect(0, 0, 1, 1) }
        const luminance = () => Array.from(context.getImageData(0, 0, 1, 1).data.slice(0, 3)).reduce((sum, value, i) => {
          const s = value / 255
          return sum + [0.2126, 0.7152, 0.0722][i] * (s <= .04045 ? s / 12.92 : ((s + .055) / 1.055) ** 2.4)
        }, 0)
        const background = luminance()
        context.fillStyle = getComputedStyle(element).color
        context.fillRect(0, 0, 1, 1)
        const foreground = luminance()
        return (Math.max(background, foreground) + .05) / (Math.min(background, foreground) + .05)
      })
      expect(contrast).toBeGreaterThanOrEqual(4.5)
      if (layout !== 'tablet' || i === 0) await page.screenshot({ path: info.outputPath(`${layout}-${i}.png`) })
    }
  }
  await page.addStyleTag({ content: 'html { font-size: 200% }' })
  await page.getByRole('tab').nth(1).click()
  const bounds = await page.getByRole('tabpanel').evaluate((panel) => ({ width: panel.clientWidth, content: panel.scrollWidth }))
  expect(bounds.content).toBeLessThanOrEqual(bounds.width + 1)
})

test('collections and tags combine with search, survive reload and undo, and preserve the map link', async ({ page }, info) => {
  test.setTimeout(90000)
  await page.goto('/app/profile')
  await page.getByRole('checkbox', { name: 'Remember listening history on this device' }).uncheck()
  await page.goto('/app/knowledge?tab=library')
  await page.evaluate(async ({ path, item }) => {
    const { knowledgeRepository } = await import(path)
    await knowledgeRepository.save(item)
    await knowledgeRepository.save({ ...item, id: 'sprint02-quote', kind: 'quote', note: '', quote: 'A fixture quotation',
      dedupeKey: 'sprint02-quote', captureMs: undefined })
  }, { path: knowledgeRepo, item: fixtureNote })
  const library = page.getByRole('tabpanel', { name: 'My Library' })
  await library.getByText('Collections and personal tags', { exact: true }).click()
  const collections = library.getByRole('region', { name: 'Collections', exact: true })
  const tags = library.getByRole('region', { name: 'Personal tags', exact: true })
  for (const name of ['Reading', 'Research']) {
    await collections.getByRole('textbox', { name: 'Collection name' }).fill(name)
    await collections.getByRole('button', { name: 'Create collection' }).click()
    await expect(collections.getByRole('button', { name: `Rename collection · ${name}` })).toBeVisible()
  }
  for (const name of ['أفكار', 'Review']) {
    await tags.getByRole('textbox', { name: 'Personal tag name' }).fill(name)
    await tags.getByRole('button', { name: 'Create tag' }).click()
    await expect(tags.getByRole('button', { name: `Rename tag · ${name}` })).toBeVisible()
  }
  await tags.getByRole('textbox', { name: 'Personal tag name' }).fill(' افكار ')
  await tags.getByRole('button', { name: 'Create tag' }).click()
  await expect(tags.getByRole('status')).toHaveText('This name is already in use.')
  await page.screenshot({ path: info.outputPath('organization-desktop.png'), fullPage: true })

  const note = library.locator('article[data-kind="idea"]')
  const quote = library.locator('article[data-kind="quote"]')
  const filter = library.getByRole('combobox', { name: 'Collection', exact: true })
  await filter.selectOption({ label: 'Reading' })
  await expect(library.getByText('This collection is empty.')).toBeVisible()
  await library.getByRole('button', { name: 'Reset filters' }).click()
  await note.getByText('Assign collections and tags', { exact: true }).click()
  for (const name of ['Reading', 'Research', 'أفكار', 'Review']) {
    const assignment = note.getByRole('checkbox', { name, exact: true })
    await assignment.click()
    await expect(assignment).toBeChecked()
  }
  await note.screenshot({ path: info.outputPath('multiple-assignments.png') })
  await quote.getByText('Assign collections and tags', { exact: true }).click()
  await quote.getByRole('checkbox', { name: 'Research', exact: true }).click()
  await expect(quote.getByRole('checkbox', { name: 'Research', exact: true })).toBeChecked()

  await filter.selectOption({ label: 'Research' })
  await expect(library.locator('article[data-kind]')).toHaveCount(2)
  await library.getByRole('radio', { name: 'Ideas' }).press('Space')
  const tagFilter = library.getByRole('group', { name: 'Personal tags', exact: true }).getByRole('button', { name: 'أفكار' })
  await tagFilter.click()
  await library.getByRole('group', { name: 'Personal tags', exact: true }).getByRole('button', { name: 'Review' }).click()
  await library.getByRole('searchbox', { name: 'Search your knowledge' }).fill('standalone')
  await expect(note).toBeVisible()
  await expect(quote).toHaveCount(0)

  await tags.getByRole('button', { name: 'Rename tag · أفكار' }).click()
  await tags.getByRole('textbox', { name: 'Rename tag' }).fill('مراجعة')
  await tags.getByRole('button', { name: 'Save name' }).click()
  await expect(library.getByRole('group', { name: 'Personal tags', exact: true }).getByRole('button', { name: 'مراجعة' })).toHaveAttribute('aria-pressed', 'true')
  await note.getByRole('button', { name: 'Remove from My Knowledge' }).click()
  await expect(note).toHaveCount(0)
  await library.getByRole('button', { name: 'Undo', exact: true }).click()
  await expect(note).toBeVisible()
  await page.reload()
  await note.getByText('Assign collections and tags', { exact: true }).click()
  await expect(note.getByRole('checkbox', { name: 'Reading', exact: true })).toBeChecked()
  await expect(note.getByRole('checkbox', { name: 'Research', exact: true })).toBeChecked()
  await expect(note.getByRole('checkbox', { name: 'مراجعة', exact: true })).toBeChecked()
  await note.getByRole('checkbox', { name: 'Review', exact: true }).click()
  await expect(note.getByRole('checkbox', { name: 'Review', exact: true })).not.toBeChecked()
  await note.getByRole('checkbox', { name: 'Reading', exact: true }).click()
  await expect(note.getByRole('checkbox', { name: 'Reading', exact: true })).not.toBeChecked()

  await library.getByText('Collections and personal tags', { exact: true }).click()
  await collections.getByRole('button', { name: 'Rename collection · Reading' }).click()
  await collections.getByRole('textbox', { name: 'Rename collection' }).fill('Read next')
  await collections.getByRole('button', { name: 'Save name' }).click()
  await expect(filter.getByRole('option', { name: 'Read next' })).toHaveCount(1)
  await collections.getByRole('button', { name: 'Delete collection · Research' }).click()
  await collections.getByRole('button', { name: 'Confirm deletion' }).click()
  await expect(filter.getByRole('option', { name: 'Research' })).toHaveCount(0)
  await tags.getByRole('button', { name: 'Delete tag · مراجعة' }).click()
  await tags.getByRole('button', { name: 'Confirm deletion' }).click()
  await expect(note.getByRole('checkbox', { name: 'مراجعة', exact: true })).toHaveCount(0)
  await expect(library.locator('article[data-kind]')).toHaveCount(2)

  await note.getByRole('link', { name: 'View in My Map' }).click()
  await expect(page.getByRole('region', { name: 'Selected passage' })).toContainText(`MA-${contentId}`)
  await page.getByRole('region', { name: 'Saved items for this evidence' }).getByRole('link').filter({ hasText: fixtureNote.note }).click()
  await expect(note).toHaveAttribute('aria-current', 'true')
  await page.setViewportSize({ width: 360, height: 780 })
  await page.getByRole('button', { name: 'التبديل إلى العربية' }).click()
  await page.getByRole('button', { name: /appearance|المظهر/i }).click()
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await page.screenshot({ path: info.outputPath('organization-mobile-rtl.png'), fullPage: true })
})

test('a collection write failure keeps the form and saved library usable', async ({ page }) => {
  await page.goto('/app/knowledge?tab=library')
  await page.evaluate(async ({ path, item }) => (await import(path)).knowledgeRepository.save(item), { path: knowledgeRepo, item: fixtureNote })
  await page.getByText('Collections and personal tags', { exact: true }).click()
  const form = page.getByRole('region', { name: 'Collections', exact: true })
  await form.getByRole('textbox').fill('Retry collection')
  await page.evaluate(() => {
    const put = IDBObjectStore.prototype.put
    IDBObjectStore.prototype.put = function (...args) {
      if (this.name === 'libraryLabels') {
        IDBObjectStore.prototype.put = put
        throw new DOMException('Fixture write failure', 'QuotaExceededError')
      }
      return put.apply(this, args)
    }
  })
  await form.getByRole('button', { name: 'Create collection' }).click()
  await expect(form.getByRole('status')).toContainText('The change couldn’t be saved')
  await expect(form.getByRole('textbox')).toHaveValue('Retry collection')
  await expect(page.locator('article[data-kind="idea"]')).toContainText(fixtureNote.note)
  await form.getByRole('button', { name: 'Create collection' }).click()
  await expect(form.getByRole('button', { name: 'Rename collection · Retry collection' })).toBeVisible()
})
