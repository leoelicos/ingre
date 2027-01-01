import '@testing-library/jest-dom'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { savedQuery, savedRecipe } from '../../../test/savedMocks'
import {
  chip,
  closeRecipeView,
  explore,
  closeSheet,
  addRecipe,
  openExplore,
  sheet,
  hasChipEl,
  pick,
  pickFromExplore,
  pickInExplore,
  recipeView,
  recipes,
  renderList,
  searchBox
} from '../../../test/renderList'
import { SEARCH_SETTLE_MS } from '../../../utils/analytics/useSearchedEvent'
import { readEvents } from '../../../utils/analytics/events'
import { SETTINGS_KEY } from '../../../utils/profile/settings'
import { originalIds, matchCounts } from '../Explore'
import { library } from '../../../utils/library/recipeLibrary'

beforeEach(() => localStorage.clear())

describe('pure helpers', () => {
  it('originalIds returns the ingredient ids of a recipe', () => {
    const recipe = library[0]
    if (recipe === undefined) throw new Error('no recipes')
    const ids = originalIds(recipe)
    expect(ids.size).toBe(recipe.ingredients.length)
    expect(ids.has(recipe.ingredients[0]?.ingredientId ?? '')).toBe(true)
  })

  it('matchCounts returns zero for non-matches and the lengths for matches', () => {
    expect(
      matchCounts({
        kind: 'none',
        ingredients: [],
        recipes: [],
        browse: []
      })
    ).toEqual({ ingredients: 0, recipes: 0 })
    expect(
      matchCounts({
        kind: 'matches',
        ingredients: [],
        recipes: []
      })
    ).toEqual({ ingredients: 0, recipes: 0 })
  })
})

type User = ReturnType<typeof userEvent.setup>
/** Puts the whole query in at once: typing key by key re-renders every result per key, slow on CI. */
const search = async (user: User, text: string): Promise<void> => {
  await user.click(searchBox())
  await user.paste(text)
}

const where = () => screen.getByLabelText('where')
/** The group under an Explore heading. */
const groupUnder = (title: string): HTMLElement => {
  const heading = explore().getByRole('heading', { level: 3, name: title })
  if (heading.parentElement === null) throw new Error(`no group ${title}`)
  return heading.parentElement
}
/** Recipe row names in a group of Explore's results, in order. */
const groupNames = (title: string) =>
  Array.from(
    groupUnder(title).querySelectorAll('button[aria-pressed]'),
    (button) =>
      document.getElementById(button.getAttribute('aria-labelledby') ?? '')
        ?.textContent
  )
const ingredientResults = () =>
  within(
    explore().getByRole('heading', { level: 3, name: 'Ingredients' })
      .parentElement ?? document.body
  )
    .getAllByRole('button')
    .filter((button) => button.hasAttribute('data-section'))
    .map((button) => button.getAttribute('aria-label'))
const browseNames = () => groupNames('Browse recipes')
const signIn = () =>
  fireEvent.click(screen.getByRole('button', { name: 'Pretend login' }))
const openFilter = () =>
  fireEvent.click(
    within(screen.getByRole('toolbar', { name: 'Explore actions' })).getByRole(
      'button',
      { name: /^Filter/ }
    )
  )

describe('Scenario: Explore lives in a sheet (#192)', () => {
  it('is off the page until "+ Recipe" opens it as a labelled dialog, search at the top with focus', () => {
    renderList()
    expect(sheet('Explore')).toBeNull()
    expect(document.getElementById('explore')).toBeNull()
    expect(screen.queryByRole('search')).toBeNull()
    openExplore()
    const dialog = screen.getByRole('dialog', { name: 'Explore' })
    expect(searchBox()).toHaveFocus()
    expect(
      within(dialog)
        .getByRole('search')
        .compareDocumentPosition(
          within(dialog).getByRole('heading', { name: 'Browse recipes' })
        ) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy()
  })

  it('Escape clears a filled search first, then closes the sheet and focus goes back to Add recipe', async () => {
    const user = userEvent.setup()
    renderList()
    await user.click(addRecipe())
    await user.paste('dahl')
    await user.keyboard('{Escape}')
    expect(searchBox()).toHaveValue('')
    await user.keyboard('{Escape}')
    expect(sheet('Explore')).toBeNull()
    await waitFor(() => expect(addRecipe()).toHaveFocus())
  })

  it('keeps the query while it is shut, so it opens where it was left', async () => {
    const user = userEvent.setup()
    renderList()
    await search(user, 'dahl')
    closeSheet()
    expect(searchBox()).toHaveValue('dahl')
    expect(groupNames('Recipes')).toEqual(['Red lentil dahl'])
  })
})

describe('Scenario: Browse and search (#181)', () => {
  it('always shows browse when blank, typing overrides it, and clearing brings it back', async () => {
    const user = userEvent.setup()
    renderList()
    const browse = browseNames()
    expect(browse.length).toBeGreaterThan(5)
    expect(browse).toEqual(
      [...browse].sort((a, b) => (a ?? '').localeCompare(b ?? ''))
    )
    await search(user, 'dahl')
    expect(
      explore().queryByRole('heading', { name: 'Browse recipes' })
    ).toBeNull()
    expect(groupNames('Recipes')).toEqual(['Red lentil dahl'])
    await user.clear(searchBox())
    expect(browseNames()).toEqual(browse)
  })

  it('Escape clears the text and brings browse back; no Enter-to-search and no ?q=', async () => {
    const user = userEvent.setup()
    renderList()
    await user.type(searchBox(), 'beef{Enter}')
    expect(where()).toHaveTextContent(/^\/$/)
    expect(
      explore().queryByRole('heading', { name: 'Browse recipes' })
    ).toBeNull()
    await user.keyboard('{Escape}')
    expect(searchBox()).toHaveValue('')
    expect(
      explore().getByRole('heading', { name: 'Browse recipes' })
    ).toBeVisible()
    expect(sheet('Explore')).toBeInTheDocument()
  })

  it('ranks starts-with, then word starts, then contains, in separate groups that sit side by side from 768px', async () => {
    const user = userEvent.setup()
    renderList()
    await search(user, 'chick')
    const recipeNames = groupNames('Recipes')
    expect(recipeNames[0]).toMatch(/^Chick/)
    const ingredients = ingredientResults()
    expect(ingredients[0]).toMatch(/^Add chicken/)
    const grid = explore().getByRole('heading', {
      level: 3,
      name: 'Ingredients'
    }).parentElement?.parentElement
    expect(grid).toHaveClass('@[768px]:grid-cols-2')
    expect(grid?.parentElement).toHaveClass('@container')
    // ingredients first (left), then recipes
    expect(grid?.firstElementChild).toHaveTextContent(/^Ingredients/)
  })

  it('every word must match, in the name or an ingredient; a group with no results is left out', async () => {
    const user = userEvent.setup()
    renderList()
    await search(user, 'lentil dahl')
    expect(groupNames('Recipes')).toEqual(['Red lentil dahl'])
    expect(explore().queryByRole('heading', { name: 'Ingredients' })).toBeNull()
    await user.clear(searchBox())
    await search(user, 'turmeric dahl')
    expect(groupNames('Recipes')).toEqual(['Red lentil dahl'])
    await user.clear(searchBox())
    await search(user, 'red lentils')
    expect(ingredientResults()).toContain('Add red lentils')
  })

  it('says No matches, then close matches, then the browse list', async () => {
    const user = userEvent.setup()
    renderList()
    await search(user, 'chikpea')
    expect(explore().getByText('No matches for ‘chikpea’')).toHaveAttribute(
      'role',
      'status'
    )
    expect(
      explore().getByRole('heading', { name: 'Close matches' })
    ).toBeVisible()
    expect(
      explore().getByRole('heading', { name: 'Browse recipes' })
    ).toBeVisible()
    await user.clear(searchBox())
    await search(user, 'zzqxw')
    expect(explore().getByText('No matches for ‘zzqxw’')).toBeInTheDocument()
    expect(
      explore().queryByRole('heading', { name: 'Close matches' })
    ).toBeNull()
    expect(
      explore().getByRole('heading', { name: 'Browse recipes' })
    ).toBeVisible()
  })
})

describe('Scenario: Explore results act in place (#181)', () => {
  it('ticks a recipe from Explore, and See recipe opens it in the full-screen view', async () => {
    const user = userEvent.setup()
    renderList()
    pickInExplore('Red lentil dahl')
    expect(
      recipes().getByRole('button', { name: 'Red lentil dahl', hidden: true })
    ).toHaveAttribute('aria-pressed', 'true')
    const see = explore().getByRole('button', {
      name: 'See recipe: Red lentil dahl'
    })
    expect(see).toHaveTextContent('See recipe')
    expect(see).toHaveAttribute('aria-haspopup', 'dialog')
    const url = window.location.href
    await user.click(see)
    const view = recipeView('Red lentil dahl')
    expect(view.getByRole('heading', { name: 'Method' })).toBeVisible()
    expect(
      screen.getByRole('dialog', { name: 'Red lentil dahl' })
    ).toHaveAttribute('aria-modal', 'true')
    /* nothing expands inline in the row */
    expect(see.closest('li')?.querySelector('[data-collapse]')).toBeNull()
    expect(window.location.href).toBe(url)
    closeRecipeView('Red lentil dahl')
    expect(screen.queryByRole('dialog', { name: 'Red lentil dahl' })).toBeNull()
    expect(see).toHaveFocus()
  })

  it('an ingredient result adds it as an extra and stays in the sheet; again says it is in Extra (#192)', async () => {
    const user = userEvent.setup()
    renderList()
    await search(user, 'banana')
    await user.click(
      explore().getAllByRole('button', { name: /Add banana/i })[0]!
    )
    expect(hasChipEl('banana')).toBe(1)
    expect(screen.getByText('Banana added to Extra')).toBeInTheDocument()
    const onList = explore().getAllByRole('button', {
      name: /banana.*on your list/i
    })[0]!
    expect(onList.closest('li')).toHaveTextContent('on your list')
    await user.click(onList)
    expect(
      explore().getByText('Banana is already in Extra')
    ).toBeInTheDocument()
    closeSheet()
    expect(hasChipEl('banana')).toBe(1)
    expect(chip('banana')).toHaveAttribute('data-category')
  })

  it('shows allergen tags on ingredient results', async () => {
    const user = userEvent.setup()
    renderList()
    await search(user, 'butter')
    const item = explore()
      .getAllByRole('button', { name: /Add butter/i })[0]!
      .closest('li')
    expect(
      within(item ?? document.body).getByRole('list', { name: 'Allergens' })
    ).toHaveTextContent('milk')
  })
})

describe('Scenario: Saved filters Explore (#181)', () => {
  it("Saved is a switch in Explore's filter, not in Recipes, and filters by the server's hearts (F4)", async () => {
    renderList('/', [savedQuery([savedRecipe('dahl')])])
    signIn()
    expect(recipes().queryByRole('switch')).toBeNull()
    explore()
    openFilter()
    fireEvent.click(explore().getByRole('switch', { name: 'Saved' }))
    expect(where()).toHaveTextContent('/?saved=1')
    await waitFor(() => expect(browseNames()).toEqual(['Red lentil dahl']))
    fireEvent.click(explore().getByRole('switch', { name: 'Saved' }))
    expect(where()).toHaveTextContent(/^\/$/)
  })

  it('closing the sheet opened by the Saved link drops ?saved=1, so the link opens it again', () => {
    renderList('/?saved=1')
    expect(sheet('Explore')).toBeInTheDocument()
    closeSheet()
    expect(where()).toHaveTextContent(/^\/$/)
    expect(sheet('Explore')).toBeNull()
  })

  it('says when nothing is saved yet', () => {
    renderList('/?saved=1')
    expect(explore().getByText(/^No saved recipes yet/)).toBeInTheDocument()
  })

  it('the Saved link opens Explore and its filter even when something is picked', () => {
    pick('dahl')
    renderList('/?saved=1')
    expect(explore().getByRole('switch', { name: 'Saved' })).toBeChecked()
  })
})

describe('Scenario: Search bar (#181, #192)', () => {
  it('sits at the top of the Explore sheet with the placeholder, not in the header', () => {
    renderList()
    expect(screen.queryByRole('search')).toBeNull()
    expect(searchBox()).toHaveAttribute(
      'placeholder',
      'Search ingredients and recipes'
    )
    expect(explore().getByRole('search')).toContainElement(searchBox())
  })

  it('a result is named by what it shows, so voice control can say what it sees (WCAG 2.5.3, #223)', async () => {
    const user = userEvent.setup()
    renderList()
    await search(user, 'banana')
    const add = explore().getAllByRole('button', { name: /Add banana/i })[0]!
    expect(add).toHaveAttribute('aria-label')
    expect(add).toHaveAccessibleName('Add banana')
    await user.click(add)
    const onList = explore().getAllByRole('button', {
      name: /banana.*on your list/i
    })[0]!
    expect(onList).toHaveAccessibleName(/banana.*on your list/i)
  })
})

describe('Explore and the profile (#224)', () => {
  it('browses A to Z until the list says what the user likes', () => {
    renderList()
    /* the first recipe A to Z, whatever the library holds (#103 grows it) */
    const first = library
      .map(({ name }) => name)
      .sort((a, b) => a.localeCompare(b))[0]
    expect(browseNames()[0]).toBe(first)
  })

  it('puts recipes like the picked ones first', () => {
    pick('egg-fried-rice')
    renderList()
    expect(browseNames()[0]).toBe('Egg fried rice')
  })

  it('lets a dislike override behaviour, so a favourite class sinks', () => {
    pick('beef-keema')
    localStorage.setItem(SETTINGS_KEY, JSON.stringify({ dislikes: ['beef'] }))
    renderList()
    const names = browseNames()
    expect(names.indexOf('Beef keema with peas')).toBeGreaterThan(
      names.indexOf('Red lentil dahl')
    )
  })

  it('never shows a locked recipe, and a lock beats a like', () => {
    localStorage.setItem(
      SETTINGS_KEY,
      JSON.stringify({ diet: 'vegetarian', likes: ['beef', 'poultry'] })
    )
    renderList()
    const names = browseNames()
    expect(names).toContain('Red lentil dahl')
    expect(names.join('|')).not.toMatch(/beef|chicken|pork|prawn/i)
  })
})

describe('Explore sections (#226)', () => {
  const filter = () =>
    within(
      explore().getByRole('group', { name: 'Filter ingredients by section' })
    )

  it('marks each ingredient result with its section: a name, and a tonal fill', async () => {
    const user = userEvent.setup()
    renderList()
    await search(user, 'o')
    const results = explore()
      .getAllByRole('button', {
        name: /^(Add|.*on your list)/
      })
      .filter((button) => button.hasAttribute('data-section'))
    expect(results.length).toBeGreaterThan(3)
    results.forEach((result) => {
      expect(result.className).toMatch(/border-l-4/)
      expect(result.getAttribute('data-section')).not.toBeNull()
      expect(result.className).toMatch(
        /(?:^| )bg-badge-[a-z]+ text-badge-[a-z]+-ink border-transparent(?: |$)/
      )
      expect(result).not.toHaveClass('bg-bg')
    })
  })

  it('tells fruit from vegetables and seafood from meat', async () => {
    const user = userEvent.setup()
    renderList()
    const sectionOf = async (name: string): Promise<string | null> => {
      await user.clear(searchBox())
      await search(user, name)
      return explore()
        .getAllByRole('button', { name: `Add ${name}` })[0]!
        .getAttribute('data-section')
    }
    expect(await sectionOf('banana')).toBe('fruit')
    expect(await sectionOf('carrot')).toBe('vegetables')
    expect(await sectionOf('beef mince')).toBe('meat')
    expect(await sectionOf('cooked prawns')).toBe('seafood')
  })

  it('narrows the ingredient results to the sections toggled, and back with none', async () => {
    const user = userEvent.setup()
    renderList()
    await search(user, 'a')
    const all = ingredientResults().length
    await user.click(filter().getByRole('button', { name: 'Fruit' }))
    expect(filter().getByRole('button', { name: 'Fruit' })).toHaveAttribute(
      'aria-pressed',
      'true'
    )
    const fruit = ingredientResults()
    expect(fruit.length).toBeLessThan(all)
    expect(fruit).toContain('Add banana')
    expect(fruit).not.toContain('Add carrot')
    await user.click(filter().getByRole('button', { name: 'Seafood' }))
    expect(ingredientResults()).toContain('Add cooked prawns')
    await user.click(filter().getByRole('button', { name: 'Fruit' }))
    await user.click(filter().getByRole('button', { name: 'Seafood' }))
    expect(ingredientResults()).toHaveLength(all)
  })

  it('has no filter when the results fall in one section', async () => {
    const user = userEvent.setup()
    renderList()
    await search(user, 'red lentils')
    expect(
      explore().queryByRole('group', { name: 'Filter ingredients by section' })
    ).toBeNull()
  })
})

describe('analytics (#222)', () => {
  const searched = () =>
    readEvents()
      .filter((event) => event.name === 'ingredient_searched')
      .map((event) => event.props)
  const settled = (count: number) =>
    waitFor(() => expect(searched()).toHaveLength(count), {
      timeout: SEARCH_SETTLE_MS * 4
    })

  it('logs ingredient_searched once with its matches, and ticket_added when a recipe is added', async () => {
    const user = userEvent.setup()
    renderList()
    await search(user, 'dahl')
    await settled(1)
    expect(searched()[0]).toEqual({
      query: 'dahl',
      ingredients: expect.any(Number),
      recipes: expect.any(Number)
    })
    expect(searched()[0]?.['recipes']).toBeGreaterThan(0)
    fireEvent.click(pickFromExplore('Red lentil dahl'))
    expect(
      readEvents().filter((event) => event.name === 'ticket_added')
    ).toHaveLength(1)
  })

  it('logs a search with no matches as zero matches', async () => {
    const user = userEvent.setup()
    renderList()
    await search(user, 'zzzzqq')
    await settled(1)
    expect(searched()[0]).toEqual({
      query: 'zzzzqq',
      ingredients: 0,
      recipes: 0
    })
  })
})
