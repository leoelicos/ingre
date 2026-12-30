import type { Locator, Page } from '@playwright/test'
import { expect, newAccount, signUp, test } from './fixtures'
import {
  CURRY,
  DAHL,
  chevron,
  chip,
  chipToggle,
  explore,
  exploreRow,
  extraRegion,
  ingredientsRegion,
  openExplore,
  panel,
  pickOption,
  pickRows,
  recipesRegion,
  row,
  setBox,
  sourceBox,
  crossOff,
  closeSheet,
  openExtra,
  toggleInExplore,
  closeRecipeView,
  recipeView
} from './page'

/* #182 Stage 2: balance-sheet ingredients, per-source amounts, recipe copies, filters. */

const BUTTER_CHICKEN = 'Butter chicken'

const question = (page: Page, name: string): Locator =>
  page.getByRole('group', { name, exact: true })
const answer = (page: Page, name: string, reply: 'Yes' | 'No') =>
  question(page, name).getByRole('button', { name: reply, exact: true }).click()
const toolbar = (page: Page, name: string): Locator =>
  page.getByRole('toolbar', { name })
const openFilter = (page: Page, section: string) =>
  toolbar(page, `${section} actions`)
    .getByRole('button', { name: /^Filter/ })
    .click()
/** Ticks a filter checkbox by its visible text (the input itself is visually hidden). */
const tick = (filter: Locator, name: string) =>
  filter.locator('label').filter({ hasText: name }).click()
/** Picks an ingredient in a filter's combo box, typing as soon as the panel opens. */
const choose = async (
  page: Page,
  filter: Locator,
  picker: string,
  option: string
) => {
  const input = filter.getByRole('combobox', { name: picker })
  await input.click()
  await input.pressSequentially(option)
  await expect(input).toHaveValue(option)
  await pickOption(page, option)
  await page.keyboard.press('Escape')
}
/** Adds a catalogue item to Extra by hand, from the search. */
const addExtra = async (page: Page, query: string, name: string) => {
  await openExplore(page)
  await page.getByRole('searchbox').fill(query)
  await page
    .getByRole('button', { name: `${name}, on your list`, exact: true })
    .click()
  await closeSheet(page)
  await expect(chip(page, query)).toHaveCount(1)
}
const openRow = (page: Page, title: string) =>
  recipesRegion(page)
    .getByRole('button', { name: `${title} details` })
    .click()

test.beforeEach(async ({ page }) => {
  await page.goto('/')
})

test.describe('balance-sheet ingredients (#182)', () => {
  test('a chip shows the total, with a box per recipe in its own unit (answers 1-2, F3)', async ({
    page
  }) => {
    await pickRows(page, BUTTER_CHICKEN, DAHL)
    await expect(chipToggle(page, 'butter')).toHaveAccessibleName(
      /^Butter, 40 g, /
    )
    await chevron(page, 'butter').click()
    const butter = panel(page, 'Butter')
    await expect(sourceBox(butter, BUTTER_CHICKEN)).toHaveValue('25')
    await expect(sourceBox(butter, DAHL)).toHaveValue('15')
    await expect(butter.getByText('Total: 40 g')).toBeVisible()
    await setBox(sourceBox(butter, DAHL), '17.5')
    await expect(butter.getByText('Total: 42.5 g')).toBeVisible()
    await expect(butter.getByRole('textbox', { name: 'Quantity' })).toHaveCount(
      0
    )
  })

  test('0 asks inline; No puts the box back to 1, Yes takes it off that recipe (answers 4-5, F2)', async ({
    page
  }) => {
    await pickRows(page, BUTTER_CHICKEN, DAHL)
    await chevron(page, 'butter').click()
    const butter = panel(page, 'Butter')
    const ask = `Remove butter from ${DAHL}?`
    await setBox(sourceBox(butter, DAHL), '0')
    await expect(
      question(page, ask).getByRole('button', { name: 'Yes' })
    ).toBeFocused()
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await answer(page, ask, 'No')
    await expect(sourceBox(butter, DAHL)).toHaveValue('1')
    await setBox(sourceBox(butter, DAHL), '0')
    await answer(page, ask, 'Yes')
    await expect(butter.getByText('Total: 25 g')).toBeVisible()
    await expect(chipToggle(page, 'butter')).toHaveAccessibleName(/in 1 recipe/)
  })

  test('removed from every recipe, a chip greys at 0, cannot be crossed off, stays after Sort and a reload, and a number restores it (answers 16-19)', async ({
    page
  }) => {
    await pickRows(page, DAHL)
    await chevron(page, 'red-lentils').click()
    const lentils = panel(page, 'Red lentils')
    await setBox(sourceBox(lentils, DAHL), '0')
    await answer(page, `Remove red lentils from ${DAHL}?`, 'Yes')
    await expect(chip(page, 'red-lentils')).toHaveAttribute(
      'data-greyed',
      'true'
    )
    await expect(chipToggle(page, 'red-lentils')).toBeDisabled()
    await expect(chip(page, 'red-lentils')).toContainText('0')
    await page.getByRole('button', { name: 'Sort', exact: true }).click()
    await page.reload()
    await expect(chip(page, 'red-lentils')).toHaveAttribute(
      'data-greyed',
      'true'
    )
    await chevron(page, 'red-lentils').click()
    await setBox(sourceBox(lentils, DAHL), '150')
    await expect(chip(page, 'red-lentils')).toHaveAttribute(
      'data-greyed',
      'false'
    )
  })

  test('Refresh asks, then resets every recipe to its original (answer 35)', async ({
    page
  }) => {
    await pickRows(page, DAHL)
    await chevron(page, 'butter').click()
    await setBox(sourceBox(panel(page, 'Butter'), DAHL), '30')
    const refresh = {
      click: async () => {
        await toolbar(page, 'Ingredients actions')
          .getByRole('button', { name: 'Export' })
          .click()
        await page
          .getByRole('menu', { name: 'Export' })
          .getByRole('menuitem', { name: 'Refresh' })
          .click()
        await expect(page.getByRole('menu', { name: 'Export' })).toHaveCount(0)
      }
    }
    const ask = 'Reset every recipe to its original ingredients and 2 portions?'
    await refresh.click()
    await answer(page, ask, 'No')
    await expect(chipToggle(page, 'butter')).toHaveAccessibleName(
      /^Butter, 30 g, /
    )
    await refresh.click()
    await answer(page, ask, 'Yes')
    await expect(chipToggle(page, 'butter')).toHaveAccessibleName(
      /^Butter, 15 g, /
    )
    await expect(
      toolbar(page, 'Ingredients actions').getByRole('button', {
        name: 'Clean up'
      })
    ).toHaveCount(0)
  })
})

test.describe('Extra (#182)', () => {
  test('empty Extra says so and offers the catalogue (answer 11, #192)', async ({
    page
  }) => {
    await openExtra(page)
    await expect(extraRegion(page)).toContainText('Nothing extra yet')
    await expect(
      extraRegion(page).getByRole('region', { name: 'Add an ingredient' })
    ).toBeVisible()
  })

  test('staples belong to their recipe at its amount; unpicking the last recipe removes them (owner decision 1)', async ({
    page
  }) => {
    await pickRows(page, DAHL)
    await expect(chip(page, 'salt')).toHaveCount(1)
    await expect(chip(page, 'salt', 'extra')).toHaveCount(0)
    await chevron(page, 'salt').click()
    await expect(sourceBox(panel(page, 'Salt'), DAHL)).toHaveValue('0.5')
    await openRow(page, DAHL)
    await expect(chip(page, 'salt', 'row-dahl')).toHaveCount(1)
    await closeRecipeView(page, DAHL)
    await toggleInExplore(page, DAHL)
    await expect(chip(page, 'salt')).toHaveCount(0)
    await expect(chip(page, 'butter')).toHaveCount(0)
  })

  test('a staple added by hand goes in Extra and stays after unpicking (owner decision 1)', async ({
    page
  }) => {
    await pickRows(page, DAHL)
    await addExtra(page, 'salt', 'Salt')
    await toggleInExplore(page, DAHL)
    await expect(chip(page, 'butter')).toHaveCount(0)
    await expect(chip(page, 'salt')).toHaveCount(1)
    await openExtra(page)
    await expect(chip(page, 'salt', 'extra')).toHaveCount(1)
  })

  test('the Extra box holds whole numbers in the base unit; 0 asks, Yes leaves the recipe amount (answers 3, 12)', async ({
    page
  }) => {
    await pickRows(page, DAHL)
    await openExplore(page)
    await page.getByRole('searchbox').fill('butter')
    await page
      .getByRole('button', {
        name: 'Butter, on your list',
        exact: true
      })
      .click()
    await closeSheet(page)
    await openExtra(page)
    await expect(chip(page, 'butter', 'extra')).toContainText('1 g')
    await chevron(page, 'butter', 'extra').click()
    const extra = panel(page, 'Butter', 'extra')
    await setBox(sourceBox(extra, 'Extra'), '3')
    await expect(chip(page, 'butter', 'extra')).toContainText('3 g')
    await closeSheet(page)
    await expect(chipToggle(page, 'butter')).toHaveAccessibleName(
      /^Butter, 18 g, /
    )
    await openExtra(page)
    if ((await panel(page, 'Butter', 'extra').count()) === 0)
      await chevron(page, 'butter', 'extra').click()
    await setBox(sourceBox(extra, 'Extra'), '0')
    await answer(page, 'Remove butter from Extra?', 'Yes')
    await expect(chip(page, 'butter', 'extra')).toHaveCount(0)
    await closeSheet(page)
    await expect(chipToggle(page, 'butter')).toHaveAccessibleName(
      /^Butter, 15 g, /
    )
  })

  test('crossed off is one state across Ingredients, Extra and rows (answer 13)', async ({
    page
  }) => {
    await pickRows(page, DAHL)
    await addExtra(page, 'salt', 'Salt')
    await openExtra(page)
    await crossOff(page, 'salt', 'extra')
    await expect(chipToggle(page, 'salt', 'extra')).toBeChecked()
    await closeSheet(page)
    await expect(chipToggle(page, 'salt')).toBeChecked()
    await openRow(page, DAHL)
    await expect(chipToggle(page, 'salt', 'row-dahl')).toBeChecked()
    await crossOff(page, 'salt', 'row-dahl')
    await closeRecipeView(page, DAHL)
    await openExtra(page)
    await expect(chipToggle(page, 'salt', 'extra')).not.toBeChecked()
  })

  test('the Extra filter offers category and crossed off, with "N hidden by filter" and Clear (answers 41, 43)', async ({
    page
  }) => {
    await pickRows(page, DAHL)
    await addExtra(page, 'salt', 'Salt')
    await openExtra(page)
    await crossOff(page, 'salt', 'extra')
    await openFilter(page, 'Extra')
    const filter = page.getByRole('group', { name: 'Filter extra' })
    await expect(filter.getByRole('checkbox')).not.toHaveCount(0)
    await expect(
      filter.getByRole('checkbox', { name: /Customised|Removed/ })
    ).toHaveCount(0)
    await tick(filter, 'Fruit & Veg')
    await expect(extraRegion(page).getByText(/hidden by filter/)).toBeVisible()
    await extraRegion(page).getByRole('button', { name: 'Clear' }).click()
    await expect(chip(page, 'salt', 'extra')).toBeVisible()
  })
})

test.describe('recipe copies (#182)', () => {
  test('editing in Ingredients customises the copy; bullets in recipe units; kept after a reload (answers 22-24, 45-46)', async ({
    page
  }) => {
    await pickRows(page, DAHL)
    await chevron(page, 'butter').click()
    await setBox(sourceBox(panel(page, 'Butter'), DAHL), '30')
    await openRow(page, DAHL)
    await expect(
      recipeView(page, DAHL).getByText('Butter 15 g → 30 g')
    ).toBeVisible()
    await page.reload()
    await expect(row(page, DAHL)).toHaveAttribute('aria-pressed', 'true')
    await expect(chipToggle(page, 'butter')).toHaveAccessibleName(
      /^Butter, 30 g, /
    )
    await openRow(page, DAHL)
    await expect(
      recipeView(page, DAHL).getByText('Butter 15 g → 30 g')
    ).toBeVisible()
  })

  test('a row adds an ingredient with the category tabs; removing asks the same question (answers 26, 28)', async ({
    page
  }) => {
    await pickRows(page, DAHL)
    await openRow(page, DAHL)
    const name = `Add an ingredient to ${DAHL}`
    await recipeView(page, DAHL).getByRole('button', { name }).click()
    const area = page.getByRole('group', { name })
    await area.getByRole('tab', { name: 'Dairy' }).click()
    await area.getByRole('button', { name: 'Feta', exact: true }).click()
    await expect(chip(page, 'feta', 'row-dahl')).toHaveCount(1)
    await expect(chip(page, 'feta')).toHaveCount(1)
    await expect(recipeView(page, DAHL).getByText(/^Added feta /)).toBeVisible()
    const feta = panel(page, 'Feta', 'row-dahl')
    await setBox(sourceBox(feta, DAHL), '0')
    await answer(page, `Remove feta from ${DAHL}?`, 'Yes')
    // an added ingredient taken out again is no longer a customisation
    await expect(chip(page, 'feta')).toHaveCount(0)
    await expect(recipeView(page, DAHL).getByText(/^Added feta /)).toHaveCount(
      0
    )
  })

  test('the same recipe picked again starts from the original (answers 20, 49)', async ({
    page
  }) => {
    await pickRows(page, DAHL)
    await chevron(page, 'butter').click()
    await setBox(sourceBox(panel(page, 'Butter'), DAHL), '30')
    await toggleInExplore(page, DAHL)
    await expect(chip(page, 'butter')).toHaveCount(0)
    await toggleInExplore(page, DAHL)
    await expect(chipToggle(page, 'butter')).toHaveAccessibleName(
      /^Butter, 15 g, /
    )
  })

  test('allergens follow the customised ingredients; Explore keeps the original (answer 29)', async ({
    page
  }) => {
    await pickRows(page, DAHL)
    await openRow(page, DAHL)
    await expect(
      recipeView(page, DAHL).getByText('Contains: milk')
    ).toBeVisible()
    await chevron(page, 'butter', 'row-dahl').click()
    await setBox(sourceBox(panel(page, 'Butter', 'row-dahl'), DAHL), '0')
    await answer(page, `Remove butter from ${DAHL}?`, 'Yes')
    await expect(
      recipeView(page, DAHL).getByText('Butter removed')
    ).toBeVisible()
    await expect(
      recipeView(page, DAHL).getByText('Contains: milk')
    ).toHaveCount(0)
    await closeRecipeView(page, DAHL)
    await openExplore(page)
    await explore(page)
      .getByRole('button', { name: `See recipe: ${DAHL}` })
      .click()
    await expect(
      recipeView(page, DAHL).getByText('Contains: milk')
    ).toBeVisible()
  })

  test('signed in, a copy saves with its customisations (answers 47-48)', async ({
    page
  }) => {
    await signUp(page, newAccount())
    await pickRows(page, DAHL)
    await chevron(page, 'butter').click()
    await setBox(sourceBox(panel(page, 'Butter'), DAHL), '30')
    await openRow(page, DAHL)
    const responses = page.waitForResponse(
      (r) =>
        r.url().includes('/graphql') &&
        (r.request().postData() ?? '').includes('saveRecipe')
    )
    await recipeView(page, DAHL)
      .getByRole('button', { name: `Save ${DAHL}` })
      .click()
    const response = await responses
    expect(response.ok()).toBe(true)
    const body: unknown = await response.json()
    expect(JSON.stringify(body)).not.toContain('"errors"')
    await expect(
      recipeView(page, DAHL).getByRole('button', { name: `Unsave ${DAHL}` })
    ).toHaveAttribute('aria-pressed', 'true')
  })
})

test.describe('filters (#182)', () => {
  test('Ingredients filter by status, with "N hidden by filter" and Clear (answers 33-34, 40, 43)', async ({
    page
  }) => {
    await pickRows(page, DAHL)
    await chevron(page, 'butter').click()
    await setBox(sourceBox(panel(page, 'Butter'), DAHL), '30')
    await openFilter(page, 'Ingredients')
    const filter = page.getByRole('group', { name: 'Filter ingredients' })
    // answer 44: no allergen filter
    await expect(filter.getByText(/allergen/i)).toHaveCount(0)
    await tick(filter, 'Customised')
    await expect(
      toolbar(page, 'Ingredients actions').getByRole('button', {
        name: 'Filter (1)'
      })
    ).toBeVisible()
    await expect(chip(page, 'butter')).toBeVisible()
    await expect(chip(page, 'tomato')).toHaveCount(0)
    await expect(
      ingredientsRegion(page).getByText(/^\d+ hidden by filter$/)
    ).toBeVisible()
    await ingredientsRegion(page).getByRole('button', { name: 'Clear' }).click()
    await expect(chip(page, 'tomato')).toBeVisible()
  })

  test('typing straight after opening a filter keeps every key and the list stays open', async ({
    page
  }) => {
    await pickRows(page, DAHL, CURRY)
    const button = toolbar(page, 'Recipes actions').getByRole('button', {
      name: /^Filter/
    })
    const filter = page.getByRole('group', { name: 'Filter recipes' })
    const input = filter.getByRole('combobox', { name: 'Contains' })
    for (const _ of [1, 2, 3]) {
      await button.click()
      // no waiting for the panel to finish opening
      await input.click()
      await input.pressSequentially('Butter')
      await expect(input).toHaveValue('Butter')
      await expect(input).toHaveAttribute('aria-expanded', 'true')
      await expect(
        page.getByRole('option', { name: 'Butter', exact: true })
      ).toBeVisible()
      await input.fill('')
      await page.keyboard.press('Escape')
      await button.click()
      await expect(filter).toBeHidden()
    }
  })

  test('Recipes filter: contains and excludes take several ingredients; filters reset on reload (answers 37, 39, 42)', async ({
    page
  }) => {
    await pickRows(page, DAHL, CURRY)
    await openFilter(page, 'Recipes')
    const filter = page.getByRole('group', { name: 'Filter recipes' })
    await choose(page, filter, 'Contains', 'Butter')
    await expect(row(page, CURRY)).toHaveCount(0)
    await expect(
      recipesRegion(page).getByText('1 hidden by filter')
    ).toBeVisible()
    await filter.getByRole('button', { name: /^Remove Butter/ }).click()
    await choose(page, filter, 'Excludes', 'Potato')
    await choose(page, filter, 'Excludes', 'Red lentils')
    await expect(
      recipesRegion(page).getByText('2 hidden by filter')
    ).toBeVisible()
    await page.reload()
    await expect(row(page, DAHL)).toBeVisible()
    await expect(row(page, CURRY)).toBeVisible()
  })
})

test.describe('#181 fixes', () => {
  test('the /search route is gone', async ({ page }) => {
    await page.goto('/search')
    await expect(page.getByText('Page Not Found')).toBeVisible()
  })
})

test.describe('owner decisions (#182)', () => {
  test('counted items read in a buying unit, singular or plural, never a bare number (owner decision 2)', async ({
    page
  }) => {
    await pickRows(page, DAHL)
    await expect(chipToggle(page, 'garlic')).toHaveAccessibleName(
      /^Garlic, 2 cloves, /
    )
    await expect(chipToggle(page, 'onion')).toHaveAccessibleName(
      /^Brown onion, ½ onion, /
    )
    await expect(chipToggle(page, 'tomato')).toHaveAccessibleName(
      /^Tomatoes, 1 tomato, /
    )
    await addExtra(page, 'garlic', 'Garlic')
    await expect(chipToggle(page, 'garlic')).toHaveAccessibleName(
      /^Garlic, 12 cloves, /
    )
    await openExtra(page)
    await expect(chip(page, 'garlic', 'extra')).toContainText('1 head')
    await chevron(page, 'garlic', 'extra').click()
    const garlic = panel(page, 'Garlic', 'extra')
    await expect(
      garlic.getByRole('textbox', { name: `${DAHL}, garlic (cloves)` })
    ).toHaveValue('2')
    await setBox(sourceBox(garlic, 'Extra'), '2')
    await expect(chip(page, 'garlic', 'extra')).toContainText('2 heads')
  })

  test('Save in Explore saves the list copy with its customisations; off the list, the original (owner decision 4)', async ({
    page
  }) => {
    await signUp(page, newAccount())
    await pickRows(page, DAHL)
    await chevron(page, 'butter').click()
    await setBox(sourceBox(panel(page, 'Butter'), DAHL), '30')
    await openExplore(page)
    const see = explore(page).getByRole('button', {
      name: `See recipe: ${DAHL}`
    })
    await see.click()
    const save = recipeView(page, DAHL).getByRole('button', {
      name: `Save ${DAHL}`
    })
    const unsave = recipeView(page, DAHL).getByRole('button', {
      name: `Unsave ${DAHL}`
    })
    const sent = async (click: () => Promise<void>) => {
      const request = page.waitForRequest((r) =>
        (r.postData() ?? '').includes('saveRecipe')
      )
      await click()
      return (await request).postData() ?? ''
    }
    const customised = await sent(() => save.click())
    expect(customised).toMatch(/"customisations":\{[^}]*"butter"/)
    await expect(unsave).toHaveAttribute('aria-pressed', 'true')
    await unsave.click()
    await expect(save).toBeVisible()
    await closeRecipeView(page, DAHL)
    await exploreRow(page, DAHL).click()
    await expect(exploreRow(page, DAHL)).toHaveAttribute(
      'aria-pressed',
      'false'
    )
    await see.click()
    const original = await sent(() => save.click())
    expect(original).toContain('"customisations"')
    expect(original).not.toMatch(/"customisations":\{[^}]*"butter"/)
  })
})
