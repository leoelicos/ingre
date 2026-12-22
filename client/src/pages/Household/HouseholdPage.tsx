import { useT } from '../../i18n'
import type { FC, FormEvent } from 'react'
import { useEffect, useState } from 'react'
import {
  Button,
  Checkbox,
  Form,
  Input,
  Label,
  TextField
} from 'react-aria-components'
import NotLoggedIn from '../../components/NotLoggedIn'
import { PageMain } from '../../components/SkipLink'
import { NoMatch } from '../Admin/NoMatch'
import { useAuthContext } from '../../utils/auth/AuthContext'
import { changeTitle } from '../../utils/changeTitle'
import { useFlag } from '../../utils/flags/useFlag'
import { useHousehold } from '../../utils/household/useHousehold'

const CARD = 'flex flex-col gap-3 rounded-card bg-surface p-4 shadow-card'
const HEADING = 'm-0 text-xl font-semibold text-text'
const BUTTON =
  'inline-flex min-h-[44px] items-center rounded-pill border border-border bg-surface px-4 font-semibold text-text data-[focus-visible]:focus-ring'
const INPUT =
  'min-h-[44px] w-full rounded-control border border-border bg-surface px-3 text-text data-[focus-visible]:focus-ring'
const LABEL = 'text-sm font-semibold text-text'

/** A one-field form: Enter or the button sends the trimmed text, and a blank one sends nothing. */
const OneField: FC<{
  label: string
  button: string
  onSend: (text: string) => void
}> = ({ label, button, onSend }) => {
  const [text, setText] = useState('')
  const submit = (event: FormEvent) => {
    event.preventDefault()
    const trimmed = text.trim()
    if (trimmed === '') return
    setText('')
    onSend(trimmed)
  }
  return (
    <Form
      onSubmit={submit}
      className="flex flex-wrap items-end gap-2"
    >
      <TextField
        value={text}
        onChange={setText}
        className="flex min-w-[10rem] flex-1 flex-col gap-1"
      >
        <Label className={LABEL}>{label}</Label>
        <Input className={INPUT} />
      </TextField>
      <Button
        type="submit"
        className={BUTTON}
      >
        {button}
      </Button>
    </Form>
  )
}

const Household: FC = () => {
  const t = useT()
  const state = useHousehold()
  const { household } = state

  if (state.cannotLoad)
    return (
      <div className={CARD}>
        <p
          role="alert"
          className="m-0 text-text"
        >
          {t('household.loadFailed')}
        </p>
        <div>
          <Button
            onPress={state.retry}
            className={BUTTON}
          >
            {t('household.retry')}
          </Button>
        </div>
      </div>
    )
  if (state.loading)
    return (
      <p
        role="status"
        className="m-0 text-text"
      >
        {t('household.loading')}
      </p>
    )

  const message =
    state.failure === null ? null : (
      <p
        role="alert"
        className="m-0 rounded-control border border-border bg-surface p-3 text-text"
      >
        {state.failure === 'join'
          ? t('household.joinFailed')
          : t('household.changeFailed')}
      </p>
    )

  if (household === null)
    return (
      <>
        {message}
        <section
          aria-labelledby="household-start"
          className={CARD}
        >
          <h2
            id="household-start"
            className={HEADING}
          >
            {t('household.start')}
          </h2>
          <p className="m-0 text-text">{t('household.startHint')}</p>
          <div>
            <Button
              onPress={() => void state.create()}
              className={BUTTON}
            >
              {t('household.start')}
            </Button>
          </div>
          <p className="m-0 text-text">{t('household.joinHint')}</p>
          <OneField
            label={t('household.codeLabel')}
            button={t('household.join')}
            onSend={(code) => void state.join(code)}
          />
        </section>
      </>
    )

  return (
    <>
      {message}
      <section
        aria-labelledby="household-list"
        className={CARD}
      >
        <h2
          id="household-list"
          className={HEADING}
        >
          {t('household.listTitle')}
        </h2>
        <p className="m-0 text-text">
          <span className="text-sm">{t('household.codeLabel')}</span>{' '}
          <strong className="font-mono text-lg tracking-widest">
            {household.inviteCode}
          </strong>
        </p>
        <p className="m-0 text-text">
          {t('household.members', { count: household.memberCount })}
        </p>
        {state.loadingItems && (
          <p
            role="status"
            className="m-0 text-text"
          >
            {t('household.loadingList')}
          </p>
        )}
        {!state.loadingItems && state.items.length === 0 && (
          <p className="m-0 text-text">{t('household.empty')}</p>
        )}
        {state.items.length > 0 && (
          <ul className="m-0 flex list-none flex-col gap-1 p-0">
            {state.items.map((item) => (
              <li
                key={item._id}
                className="flex items-center gap-2"
              >
                <Checkbox
                  isSelected={item.checked}
                  onChange={() => void state.toggle(item)}
                  className="flex min-h-[44px] flex-1 cursor-pointer items-center gap-2 text-text data-[focus-visible]:focus-ring data-[selected]:line-through"
                >
                  {item.name}
                </Checkbox>
                <Button
                  aria-label={t('household.remove', { name: item.name })}
                  onPress={() => void state.remove(item)}
                  className={BUTTON}
                >
                  ×
                </Button>
              </li>
            ))}
          </ul>
        )}
        <OneField
          label={t('household.addLabel')}
          button={t('household.add')}
          onSend={(name) => void state.add(name)}
        />
        <div>
          <Button
            onPress={() => void state.leave()}
            className={BUTTON}
          >
            {t('household.leave')}
          </Button>
        </div>
      </section>
    </>
  )
}

/**
 * Household lists (A.3): behind the `household` flag. One shared list per household, found by
 * invite code, refreshed by polling (no WebSockets).
 */
export const HouseholdPage: FC = () => {
  const t = useT()
  const enabled = useFlag('household')
  const loggedIn = useAuthContext()[0].loggedIn
  useEffect(() => changeTitle(t('household.title')), [t])
  if (!enabled) return <NoMatch />
  return (
    <PageMain className="mx-auto flex w-full max-w-layout flex-col gap-6 px-gutter pb-8 pt-4">
      <h1 className="m-0 text-2xl font-semibold text-text">
        {t('household.title')}
      </h1>
      <p className="m-0 text-text">{t('household.intro')}</p>
      {loggedIn ? <Household /> : <NotLoggedIn />}
    </PageMain>
  )
}
