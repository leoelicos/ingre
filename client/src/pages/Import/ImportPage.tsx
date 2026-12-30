import { useT } from '../../i18n'
import type { Translate } from '../../i18n/useT'
import type { FC, FormEvent } from 'react'
import { useEffect, useRef, useState } from 'react'
import { useApolloClient, useMutation, useQuery } from '@apollo/client'
import {
  offlineSyncOn,
  queueAfterFailure,
  queueChange,
  shouldQueueNow
} from '../../utils/sync/offlineGate'
import { newOfflineId } from '../../utils/sync/offlineQueue'
import { Button } from 'react-aria-components'
import NotLoggedIn from '../../components/NotLoggedIn'
import { PrimaryButton } from '../../components/PrimaryButton'
import { PageMain } from '../../components/SkipLink'
import { IMPORT_RECIPE, SAVE_RECIPE } from '../../lib/apollo/graphQL/mutations'
import {
  GET_IMPORT_JOB,
  GET_SAVED_RECIPES
} from '../../lib/apollo/graphQL/queries'
import { changeTitle } from '../../utils/changeTitle'
import { useAuthContext } from '../../utils/auth/AuthContext'
import { useFlag } from '../../utils/flags/useFlag'
import {
  addRow,
  blankDraft,
  fromImport,
  problemWith,
  toRecipeInput,
  type EditableDraft,
  type Problem
} from '../../utils/recipeImport/draft'
import { updateSaved } from '../../utils/saved/useSaved'
import { NoMatch } from '../Admin/NoMatch'

/** How often a running import is asked about. */
const POLL_MS = 2000

const CARD = 'flex flex-col gap-3 rounded-card bg-surface p-4 shadow-card'
const FIELD =
  'min-h-[44px] w-full rounded-control border border-border bg-surface px-3 text-text focus-visible:focus-ring'
const SECONDARY =
  'inline-flex min-h-[44px] items-center rounded-pill border border-border bg-surface px-4 font-semibold text-text data-[focus-visible]:focus-ring'

const problemText = (t: Translate, problem: Problem): string =>
  ({
    name: t('importRecipe.problemName'),
    portions: t('importRecipe.problemPortions'),
    ingredients: t('importRecipe.problemIngredients'),
    quantity: t('importRecipe.problemQuantity')
  }[problem])

const Editor: FC<{
  draft: EditableDraft
  problem: Problem | null
  saving: boolean
  onChange: (next: EditableDraft) => void
  onSave: () => void
  onDiscard: () => void
}> = ({ draft, problem, saving, onChange, onSave, onDiscard }) => {
  const t = useT()
  const setRow = (
    key: number,
    change: Partial<EditableDraft['rows'][number]>
  ) =>
    onChange({
      ...draft,
      rows: draft.rows.map((row) =>
        row.key === key ? { ...row, ...change } : row
      )
    })
  return (
    <section
      aria-labelledby="import-check"
      className={CARD}
    >
      <h2
        id="import-check"
        className="m-0 text-xl font-semibold text-text"
      >
        {t('importRecipe.checkTitle')}
      </h2>
      <p className="m-0 text-text">{t('importRecipe.checkIntro')}</p>
      <label className="flex flex-col gap-1 text-text">
        {t('importRecipe.name')}
        <input
          className={FIELD}
          value={draft.name}
          onChange={(e) => onChange({ ...draft, name: e.target.value })}
        />
      </label>
      <label className="flex flex-col gap-1 text-text">
        {t('importRecipe.servings')}
        <input
          className={FIELD}
          inputMode="numeric"
          value={draft.portions}
          onChange={(e) => onChange({ ...draft, portions: e.target.value })}
        />
      </label>
      <fieldset className="m-0 flex flex-col gap-2 border-0 p-0">
        <legend className="mb-1 font-semibold text-text">
          {t('importRecipe.ingredients')}
        </legend>
        {draft.rows.map((row, index) => (
          <div
            key={row.key}
            className="grid grid-cols-[5rem_5rem_1fr] gap-2"
          >
            <input
              className={FIELD}
              inputMode="decimal"
              aria-label={t('importRecipe.quantityOf', { n: index + 1 })}
              value={row.quantity}
              onChange={(e) => setRow(row.key, { quantity: e.target.value })}
            />
            <input
              className={FIELD}
              aria-label={t('importRecipe.unitOf', { n: index + 1 })}
              value={row.measure}
              onChange={(e) => setRow(row.key, { measure: e.target.value })}
            />
            <input
              className={FIELD}
              aria-label={t('importRecipe.nameOf', { n: index + 1 })}
              value={row.name}
              onChange={(e) => setRow(row.key, { name: e.target.value })}
            />
            <Button
              className={`${SECONDARY} col-span-3 justify-self-start`}
              onPress={() =>
                onChange({
                  ...draft,
                  rows: draft.rows.filter(({ key }) => key !== row.key)
                })
              }
            >
              {t('importRecipe.remove', { n: index + 1 })}
            </Button>
          </div>
        ))}
        <div>
          <Button
            className={SECONDARY}
            onPress={() => onChange(addRow(draft))}
          >
            {t('importRecipe.addIngredient')}
          </Button>
        </div>
      </fieldset>
      {draft.steps.length > 0 && (
        <section aria-labelledby="import-steps">
          <h3
            id="import-steps"
            className="m-0 text-base font-semibold text-text"
          >
            {t('importRecipe.stepsTitle')}
          </h3>
          <ol className="text-text">
            {draft.steps.map((step, index) => (
              <li key={index}>{step}</li>
            ))}
          </ol>
        </section>
      )}
      {draft.sourceUrl !== '' && (
        <p className="m-0">
          <a
            href={draft.sourceUrl}
            rel="noopener noreferrer"
            target="_blank"
            className="text-primary underline focus-visible:focus-ring"
          >
            {t('importRecipe.source')}
          </a>
        </p>
      )}
      {problem !== null && (
        <p
          role="alert"
          className="m-0 font-semibold text-error"
        >
          {problemText(t, problem)}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <PrimaryButton
          onPress={onSave}
          isDisabled={saving}
        >
          {saving ? t('importRecipe.saving') : t('importRecipe.save')}
        </PrimaryButton>
        <Button
          className={SECONDARY}
          onPress={onDiscard}
        >
          {t('importRecipe.discard')}
        </Button>
      </div>
    </section>
  )
}

const Importer: FC<{ pollMs: number }> = ({ pollMs }) => {
  const t = useT()
  const { cache } = useApolloClient()
  const [address, setAddress] = useState('')
  const [jobId, setJobId] = useState<string | null>(null)
  const [draft, setDraft] = useState<EditableDraft | null>(null)
  const [problem, setProblem] = useState<Problem | null>(null)
  const [message, setMessage] = useState('')
  const [savedName, setSavedName] = useState('')
  const loaded = useRef('')
  const [start, { loading: starting }] = useMutation(IMPORT_RECIPE)
  const [save, { loading: saving }] = useMutation(SAVE_RECIPE)
  const { data: saved } = useQuery(GET_SAVED_RECIPES)
  const [finished, setFinished] = useState(false)
  const { data } = useQuery(GET_IMPORT_JOB, {
    variables: { id: jobId ?? '' },
    skip: jobId === null,
    fetchPolicy: 'network-only',
    pollInterval: finished ? 0 : pollMs
  })
  const job = jobId === null ? null : data?.importJob ?? null
  useEffect(() => {
    if (job === null) return
    if (job.status === 'DONE' || job.status === 'FAILED') setFinished(true)
    if (job.draft !== null && loaded.current !== job._id) {
      loaded.current = job._id
      setDraft(fromImport(job.draft))
    }
  }, [job])

  const begin = (event: FormEvent) => {
    event.preventDefault()
    setMessage('')
    setSavedName('')
    setDraft(null)
    setProblem(null)
    setFinished(false)
    start({
      variables: { url: address },
      onCompleted: ({ importRecipe }) => setJobId(importRecipe._id)
    }).catch((error: Error) => setMessage(error.message))
  }
  const byHand = () => {
    setJobId(null)
    setSavedName('')
    setMessage('')
    setDraft(blankDraft())
  }
  const discard = () => {
    setDraft(null)
    setProblem(null)
    setJobId(null)
  }
  const confirm = (current: EditableDraft) => {
    const found = problemWith(current)
    setProblem(found)
    if (found !== null) return
    setMessage('')
    if (shouldQueueNow()) {
      // B.9: offline, the save waits in the offline queue.
      const input = toRecipeInput(current)
      queueChange({
        key: 'saved-import:' + input.name,
        kind: 'saveRecipe',
        payload: { input, localId: newOfflineId() }
      })
        .then(() => {
          setSavedName(input.name)
          setDraft(null)
          setJobId(null)
          setAddress('')
        })
        .catch(() => setMessage(t('importRecipe.saveFailed')))
      return
    }
    save({
      variables: { input: toRecipeInput(current) },
      onCompleted: ({ saveRecipe }) => {
        updateSaved(cache, (all) => [...all, saveRecipe])
        setSavedName(saveRecipe.name)
        setDraft(null)
        setJobId(null)
        setAddress('')
      }
    }).catch(async (error: unknown) => {
      // B.9: a save that failed because the server could not be reached waits to sync.
      const input = toRecipeInput(current)
      const queued =
        offlineSyncOn() &&
        (await queueAfterFailure(error, {
          key: 'saved-import:' + input.name,
          kind: 'saveRecipe',
          payload: { input, localId: newOfflineId() }
        }))
      if (queued) {
        setSavedName(input.name)
        setDraft(null)
        setJobId(null)
        setAddress('')
        return
      }
      setMessage(t('importRecipe.saveFailed'))
    })
  }

  const failed = job !== null && job.status === 'FAILED'
  const imported = (saved?.getSavedRecipes ?? []).filter(
    ({ libraryId }) => libraryId === null
  )
  return (
    <>
      <h1 className="m-0 text-2xl font-semibold text-text">
        {t('importRecipe.title')}
      </h1>
      <p className="m-0 text-text">{t('importRecipe.intro')}</p>
      <form
        onSubmit={begin}
        className={CARD}
      >
        <label className="flex flex-col gap-1 text-text">
          {t('importRecipe.address')}
          <input
            type="url"
            inputMode="url"
            autoComplete="off"
            placeholder="https://"
            className={FIELD}
            value={address}
            onChange={(e) => setAddress(e.target.value)}
          />
        </label>
        <div className="flex flex-wrap gap-2">
          <PrimaryButton
            type="submit"
            isDisabled={starting || (jobId !== null && !finished)}
          >
            {t('importRecipe.import')}
          </PrimaryButton>
          <Button
            className={SECONDARY}
            onPress={byHand}
          >
            {t('importRecipe.byHand')}
          </Button>
        </div>
      </form>
      <div
        role="status"
        className="min-h-6 text-text"
      >
        {job?.status === 'QUEUED' && t('importRecipe.queued')}
        {job?.status === 'RUNNING' && t('importRecipe.running')}
        {draft !== null && job !== null && t('importRecipe.ready')}
        {savedName !== '' && t('importRecipe.saved', { name: savedName })}
      </div>
      {(message !== '' || failed) && (
        <p
          role="alert"
          className="m-0 font-semibold text-error"
        >
          {message}
          {failed && job.error}
        </p>
      )}
      {draft !== null && (
        <Editor
          draft={draft}
          problem={problem}
          saving={saving}
          onChange={setDraft}
          onSave={() => confirm(draft)}
          onDiscard={discard}
        />
      )}
      <section
        aria-labelledby="import-list"
        className={CARD}
      >
        <h2
          id="import-list"
          className="m-0 text-xl font-semibold text-text"
        >
          {t('importRecipe.listTitle')}
        </h2>
        {imported.length === 0 ? (
          <p className="m-0 text-text">{t('importRecipe.listEmpty')}</p>
        ) : (
          <ul className="m-0 list-disc pl-5 text-text">
            {imported.map((recipe) => (
              <li key={recipe._id}>{recipe.name}</li>
            ))}
          </ul>
        )}
      </section>
    </>
  )
}

/** Import a recipe from a web page (A.4). Needs an account: the server reads the page for you. */
export const ImportScreen: FC<{ pollMs?: number }> = ({ pollMs = POLL_MS }) => {
  const t = useT()
  useEffect(() => changeTitle(t('importRecipe.title')), [t])
  const [auth] = useAuthContext()
  return (
    <PageMain className="mx-auto flex w-full max-w-layout flex-col gap-6 px-gutter pb-8 pt-4">
      {auth.loggedIn ? <Importer pollMs={pollMs} /> : <NotLoggedIn />}
    </PageMain>
  )
}

/** The route: behind the recipeimport flag (turned on in Settings), else the not-found page. */
export const ImportPage: FC = () =>
  useFlag('recipeimport') ? <ImportScreen /> : <NoMatch />
