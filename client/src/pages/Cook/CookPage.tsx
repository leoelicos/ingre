import type { FC } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { PageMain } from '../../components/SkipLink'
import { useFlag } from '../../utils/flags/useFlag'
import { library } from '../../utils/library/recipeLibrary'
import { NoMatch } from '../Admin/NoMatch'
import { CookMode } from './CookMode'

/** /cook/:id (A.2), behind the cookmode flag: a recipe from the library in cook mode. */
export const CookPage: FC = () => {
  const enabled = useFlag('cookmode')
  const { id } = useParams()
  const navigate = useNavigate()
  const recipe = library.find((one) => one.id === id)
  return !enabled || recipe === undefined ? (
    <PageMain>
      <NoMatch />
    </PageMain>
  ) : (
    <CookMode
      recipe={recipe}
      onExit={() => navigate('/')}
    />
  )
}
