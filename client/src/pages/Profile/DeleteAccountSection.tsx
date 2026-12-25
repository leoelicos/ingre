/*
 * D.17: "Delete account" on Profile, for signed-in people only. Deleting takes two steps: the
 * first button asks, and only the explicit "Yes, delete my account" calls the deleteAccount
 * mutation. On success the person is signed out, the cached data is cleared and Profile shows
 * the signed-out view. On failure nothing changes and an error is shown.
 */
import type { FC } from 'react'
import { useState } from 'react'
import { Button } from 'react-aria-components'
import { gql, useApolloClient, useMutation } from '@apollo/client'
import { useT } from '../../i18n'
import { useAuth } from '../../hooks/useAuth'

export const DELETE_ACCOUNT = gql`
  mutation DeleteAccount {
    deleteAccount
  }
`

const CARD = 'flex flex-col gap-3 rounded-card bg-surface p-4 shadow-card'
const HEADING = 'm-0 text-xl font-semibold text-text'
const BUTTON =
  'inline-flex min-h-[44px] items-center rounded-pill border border-border bg-surface px-4 font-semibold text-text data-[focus-visible]:focus-ring'

type Step = 'idle' | 'confirm' | 'deleting'

export const DeleteAccountSection: FC = () => {
  const t = useT()
  const { handleLogout } = useAuth()
  const client = useApolloClient()
  const [deleteAccount] = useMutation<{ deleteAccount: boolean }>(
    DELETE_ACCOUNT
  )
  const [step, setStep] = useState<Step>('idle')
  const [failed, setFailed] = useState(false)

  const confirm = async () => {
    setStep('deleting')
    setFailed(false)
    try {
      const { data } = await deleteAccount()
      if (data?.deleteAccount !== true) throw new Error('not deleted')
      handleLogout()
      await client.clearStore()
    } catch {
      setFailed(true)
      setStep('confirm')
    }
  }

  return (
    <section
      aria-labelledby="profile-delete-account"
      className={CARD}
    >
      <h2
        id="profile-delete-account"
        className={HEADING}
      >
        {t('profile.delete.heading')}
      </h2>
      <p className="m-0 text-text">{t('profile.delete.hint')}</p>
      {step === 'idle' ? (
        <div>
          <Button
            onPress={() => setStep('confirm')}
            className={BUTTON}
          >
            {t('profile.delete.start')}
          </Button>
        </div>
      ) : (
        <div
          role="group"
          aria-labelledby="profile-delete-question"
          className="flex flex-col gap-3"
        >
          <p
            id="profile-delete-question"
            className="m-0 font-semibold text-text"
          >
            {t('profile.delete.confirmQuestion')}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button
              onPress={() => void confirm()}
              isDisabled={step === 'deleting'}
              className={BUTTON}
            >
              {step === 'deleting'
                ? t('profile.delete.deleting')
                : t('profile.delete.confirm')}
            </Button>
            <Button
              onPress={() => {
                setStep('idle')
                setFailed(false)
              }}
              isDisabled={step === 'deleting'}
              className={BUTTON}
            >
              {t('profile.delete.cancel')}
            </Button>
          </div>
        </div>
      )}
      {failed && (
        <p
          role="alert"
          className="m-0 text-text"
        >
          {t('profile.delete.failed')}
        </p>
      )}
    </section>
  )
}
