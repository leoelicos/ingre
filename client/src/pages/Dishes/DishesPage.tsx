import { useT } from '../../i18n'
import type { FC } from 'react'
import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { changeTitle } from '../../utils/changeTitle'
import { DishStorySection } from '../../components/RecipeView/DishStorySection'

import {
  filterDishes,
  searchDishes,
  siblingDishes,
  type IndexedDish
} from '../../utils/library/dishLibrary'

const FullScreenRecipeModal = lazy(() =>
  import('../../components/RecipeView/FullScreenRecipeModal').then((mod) => ({
    default: mod.FullScreenRecipeModal
  }))
)

type RawDish = {
  id: string
  name: string
  cuisine: string
  category: string
  score: 3 | 4 | 5
  nameLine?: string
  aliases?: string[]
  description?: string
  family?: string
  sources: { title: string; url: string }[]
}

const PAGE = 40

const normalize = (row: RawDish): IndexedDish => ({
  id: row.id,
  name: row.name,
  cuisine: row.cuisine,
  category: row.category,
  score: row.score,
  nameLine: row.nameLine ?? '',
  aliases: row.aliases ?? [],
  description: row.description ?? '',
  family: row.family ?? '',
  sources: row.sources
})

let indexCache: Promise<IndexedDish[]> | null = null

export const clearDishIndexCache = (): void => {
  indexCache = null
}

const loadDishIndex = (): Promise<IndexedDish[]> => {
  if (!indexCache) {
    indexCache = fetch('/dishIndex.json')
      .then((response) => {
        if (!response.ok) throw new Error('dish index')
        return response.json() as Promise<RawDish[]>
      })
      .then((rows) => rows.map(normalize))
  }
  return indexCache
}

const useDishes = (): {
  dishes: IndexedDish[] | null
  failed: boolean
} => {
  const [dishes, setDishes] = useState<IndexedDish[] | null>(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let live = true
    loadDishIndex().then(
      (rows) => {
        if (live) setDishes(rows)
      },
      () => {
        if (live) setFailed(true)
      }
    )
    return () => {
      live = false
    }
  }, [])
  return { dishes, failed }
}

const byName = (rows: IndexedDish[]): IndexedDish[] =>
  [...rows].sort((a, b) => a.name.localeCompare(b.name))

export const DishesPage: FC = () => {
  const t = useT()
  const { dishes, failed } = useDishes()
  const [query, setQuery] = useState('')
  const [cuisine, setCuisine] = useState('')
  const [category, setCategory] = useState('')
  const [shown, setShown] = useState(PAGE)

  useEffect(() => {
    changeTitle(t('dish.indexTitle'))
  }, [t])

  const cuisines = useMemo(
    () => [...new Set((dishes ?? []).map((dish) => dish.cuisine))].sort(),
    [dishes]
  )
  const categories = useMemo(
    () =>
      [
        ...new Set((dishes ?? []).map((dish) => dish.category).filter(Boolean))
      ].sort(),
    [dishes]
  )
  const matches = useMemo(
    () =>
      byName(
        filterDishes(searchDishes(dishes ?? [], query), cuisine, category)
      ),
    [dishes, query, cuisine, category]
  )
  const visible = matches.slice(0, shown)

  return (
    <div className="mx-auto flex w-full max-w-layout flex-col-reverse gap-4 px-4 py-4 motion-reduce:transition-none sm:flex-col">
      <form
        className="sticky bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-10 flex flex-col gap-2 rounded-card border border-border bg-surface p-3 sm:static"
        role="search"
        onSubmit={(event) => event.preventDefault()}
      >
        <label
          className="text-sm font-semibold text-text"
          htmlFor="dish-search"
        >
          {t('dish.search')}
        </label>
        <input
          id="dish-search"
          className="min-h-12 rounded-control border border-border bg-bg px-3 text-text focus-visible:focus-ring"
          type="search"
          value={query}
          placeholder={t('dish.searchPlaceholder')}
          onChange={(event) => {
            setQuery(event.target.value)
            setShown(PAGE)
          }}
        />
      </form>
      <div className="flex flex-col gap-4">
        <header className="flex flex-col gap-2">
          <h1 className="text-2xl font-semibold text-text">
            {t('dish.indexTitle')}
          </h1>
          <p className="text-text-secondary">{t('dish.indexIntro')}</p>
          {failed ? (
            <p
              role="alert"
              className="text-text"
            >
              {t('dish.loadFailed')}
            </p>
          ) : null}
          {dishes === null && !failed ? (
            <p
              role="status"
              className="text-text-secondary"
            >
              {t('dish.loading')}
            </p>
          ) : null}
          <p
            role="status"
            className="text-sm text-text-secondary"
          >
            {t('dish.count', { count: matches.length })}
          </p>
        </header>
        <div className="flex flex-col gap-3 sm:flex-row">
          <label className="flex flex-1 flex-col gap-1 text-sm text-text">
            {t('dish.cuisine')}
            <select
              className="min-h-12 rounded-control border border-border bg-bg px-2 focus-visible:focus-ring"
              value={cuisine}
              onChange={(event) => {
                setCuisine(event.target.value)
                setShown(PAGE)
              }}
            >
              <option value="">{t('dish.allCuisines')}</option>
              {cuisines.map((item) => (
                <option
                  key={item}
                  value={item}
                >
                  {item}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-1 flex-col gap-1 text-sm text-text">
            {t('dish.category')}
            <select
              className="min-h-12 rounded-control border border-border bg-bg px-2 focus-visible:focus-ring"
              value={category}
              onChange={(event) => {
                setCategory(event.target.value)
                setShown(PAGE)
              }}
            >
              <option value="">{t('dish.allCategories')}</option>
              {categories.map((item) => (
                <option
                  key={item}
                  value={item}
                >
                  {item}
                </option>
              ))}
            </select>
          </label>
        </div>
        {visible.length === 0 ? (
          <p className="text-text-secondary">{t('dish.empty')}</p>
        ) : (
          <ul className="m-0 flex list-none flex-col gap-2 p-0">
            {visible.map((dish) => (
              <li key={dish.id}>
                <Link
                  className="block rounded-control border border-border bg-surface px-3 py-3 text-text no-underline transition-colors duration-500 motion-reduce:transition-none focus-visible:focus-ring"
                  to={`/dishes/${dish.id}`}
                >
                  <span className="font-semibold">{dish.name}</span>
                  <span className="mt-1 block text-sm text-text-secondary">
                    {dish.cuisine}
                    {dish.category ? ` · ${dish.category}` : ''}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
        {shown < matches.length ? (
          <button
            type="button"
            className="min-h-12 rounded-control border border-border bg-surface px-4 font-semibold text-text focus-visible:focus-ring"
            onClick={() => setShown((count) => count + PAGE)}
          >
            {t('dish.more')}
          </button>
        ) : null}
      </div>
    </div>
  )
}

export const DishDetailPage: FC = () => {
  const t = useT()
  const { id } = useParams()
  const { dishes, failed } = useDishes()
  const [fullScreen, setFullScreen] = useState(false)
  const dish = (dishes ?? []).find((item) => item.id === id)

  useEffect(() => {
    changeTitle(dish?.name ?? t('dish.missing'))
  }, [dish, t])

  if (failed) {
    return (
      <div className="mx-auto flex max-w-layout flex-col gap-3 px-4 py-4">
        <p
          role="alert"
          className="text-text"
        >
          {t('dish.loadFailed')}
        </p>
        <Link
          className="text-primary focus-visible:focus-ring"
          to="/dishes"
        >
          {t('dish.back')}
        </Link>
      </div>
    )
  }

  if (!dishes) {
    return (
      <p
        role="status"
        className="mx-auto max-w-layout px-4 py-4 text-text-secondary"
      >
        {t('dish.loading')}
      </p>
    )
  }

  if (!dish) {
    return (
      <div className="mx-auto flex max-w-layout flex-col gap-3 px-4 py-4">
        <p className="text-text">{t('dish.missing')}</p>
        <Link
          className="text-primary focus-visible:focus-ring"
          to="/dishes"
        >
          {t('dish.back')}
        </Link>
      </div>
    )
  }

  const source = dish.sources[0]
  const siblings = siblingDishes(dishes, dish).slice(0, 12)
  const attest =
    dish.score === 5
      ? t('dish.attest5')
      : dish.score === 4
      ? t('dish.attest4')
      : t('dish.attest3')

  return (
    <article className="mx-auto flex w-full max-w-layout flex-col gap-4 px-4 py-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          className="text-sm text-primary focus-visible:focus-ring"
          to="/dishes"
        >
          {t('dish.back')}
        </Link>
        <button
          type="button"
          aria-haspopup="dialog"
          aria-label={t('recipeView.openFullScreenLabel', { title: dish.name })}
          onClick={() => setFullScreen(true)}
          className="inline-flex min-h-12 items-center gap-2 rounded-control border border-border bg-surface px-4 font-semibold text-text focus-visible:focus-ring"
        >
          <span aria-hidden="true">⤢</span>
          {t('recipeView.openFullScreenLabel', { title: dish.name })}
        </button>
      </div>
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold text-text">{dish.name}</h1>
        {dish.nameLine ? (
          <p className="text-text-secondary">{dish.nameLine}</p>
        ) : null}
        <p className="text-text">
          <span className="text-text-secondary">{t('dish.cuisine')}: </span>
          {dish.cuisine}
        </p>
        {dish.category ? (
          <p className="text-text">
            <span className="text-text-secondary">{t('dish.category')}: </span>
            {dish.category}
          </p>
        ) : null}
      </header>
      {dish.aliases.length > 0 ? (
        <section>
          <h2 className="text-lg font-semibold text-text">
            {t('dish.otherNames')}
          </h2>
          <ul className="m-0 list-disc pl-5 text-text">
            {dish.aliases.map((alias) => (
              <li key={alias}>{alias}</li>
            ))}
          </ul>
        </section>
      ) : null}
      {dish.description ? (
        <p className="text-text">{dish.description}</p>
      ) : null}
      <DishStorySection catalogueId={dish.id} />
      <p className="text-text">
        {attest}
        {source ? ` ${source.title}.` : ''}
      </p>
      {siblings.length > 0 ? (
        <section>
          <h2 className="text-lg font-semibold text-text">
            {t('dish.siblings')}
          </h2>
          <ul className="m-0 flex list-none flex-col gap-1 p-0">
            {siblings.map((other) => (
              <li key={other.id}>
                <Link
                  className="text-primary focus-visible:focus-ring"
                  to={`/dishes/${other.id}`}
                >
                  {other.name}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {dish.sources.length > 0 ? (
        <section>
          <h2 className="text-lg font-semibold text-text">
            {t('dish.sources')}
          </h2>
          <ul className="m-0 flex list-none flex-col gap-1 p-0">
            {dish.sources.map((item) => (
              <li key={item.url}>
                <a
                  className="text-primary focus-visible:focus-ring"
                  href={item.url}
                >
                  {item.title}
                </a>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {fullScreen ? (
        <Suspense fallback={null}>
          <FullScreenRecipeModal
            title={dish.name}
            isOpen={fullScreen}
            onClose={() => setFullScreen(false)}
          >
            {dish.nameLine ? (
              <p className="m-0 text-text-secondary">{dish.nameLine}</p>
            ) : null}
            <p className="m-0 text-text">
              <span className="text-text-secondary">{t('dish.cuisine')}: </span>
              {dish.cuisine}
            </p>
            {dish.description ? (
              <p className="m-0 text-text">{dish.description}</p>
            ) : null}
            <DishStorySection catalogueId={dish.id} />
            <p className="m-0 text-text">
              {attest}
              {source ? ` ${source.title}.` : ''}
            </p>
          </FullScreenRecipeModal>
        </Suspense>
      ) : null}
    </article>
  )
}
