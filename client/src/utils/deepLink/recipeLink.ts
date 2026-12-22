/**
 * D.3: the link that opens a recipe. One shape, https://<site>/recipe/<id>, shared by the
 * web router and (once decided) the iOS Universal Link and Android App Link.
 * Only this parser knows the shape, so changing it is a one-file change.
 * Not wired into the router yet: see the PR's open questions.
 */

/** Hosts that count as ingré. The first is the production site. */
const PRODUCTION_HOST = 'ingre.vercel.app'
export const RECIPE_LINK_HOSTS: readonly string[] = [PRODUCTION_HOST]

/** A catalogue recipe id: lower-case words joined by hyphens, e.g. "egg-fried-rice". */
const RECIPE_ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

const PATH = /^\/recipe\/([^/]+)\/?$/

/**
 * The recipe id in a link, or null when it is not a recipe link on an allowed host.
 * Accepts https links and bare paths; anything else (http, other schemes, odd ids) is null.
 */
export const parseRecipeLink = (
  link: string,
  hosts: readonly string[] = RECIPE_LINK_HOSTS
): string | null => {
  let url: URL
  try {
    url = new URL(link, `https://${PRODUCTION_HOST}`)
  } catch {
    return null
  }
  if (url.protocol !== 'https:' || !hosts.includes(url.hostname)) return null
  const id = PATH.exec(url.pathname)?.[1]
  return id !== undefined && RECIPE_ID.test(id) ? id : null
}

/** The link for a recipe id; throws for an id that is not a catalogue slug. */
export const recipeLinkFor = (
  id: string,
  host: string = PRODUCTION_HOST
): string => {
  if (!RECIPE_ID.test(id)) throw new Error(`Not a recipe id: ${id}`)
  return `https://${host}/recipe/${id}`
}
