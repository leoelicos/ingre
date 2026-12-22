import type { NextFunction, Request, Response } from 'express'
import {
  GraphQLError,
  ASTVisitor,
  FragmentDefinitionNode,
  SelectionSetNode,
  ValidationRule
} from 'graphql'

/**
 * B.8: API abuse protection. At most 100 requests per minute per IP (429 above that),
 * and GraphQL queries at most 10 levels deep. In memory, in this server process; no
 * external service. Off unless RATE_LIMIT=on.
 */

export const MAX_REQUESTS_PER_MINUTE = 100
export const MAX_QUERY_DEPTH = 10
export const MAX_TRACKED_IPS = 10_000
const WINDOW_MS = 60_000

export const limitsEnabled = (
  env: Record<string, string | undefined> = process.env
): boolean => env['RATE_LIMIT'] === 'on'

interface Window {
  count: number
  start: number
}

/** Fixed one-minute windows per IP. */
export const createRateLimiter = (
  now: () => number = Date.now,
  maxTrackedIps: number = MAX_TRACKED_IPS
) => {
  const windows = new Map<string, Window>()
  const prune = (time: number): void => {
    for (const [ip, window] of windows)
      if (time - window.start >= WINDOW_MS) windows.delete(ip)
  }
  return {
    /** Records a request from `ip`; true when it is within the limit. */
    hit(ip: string): boolean {
      const time = now()
      const window = windows.get(ip)
      if (window === undefined || time - window.start >= WINDOW_MS) {
        prune(time)
        while (windows.size >= maxTrackedIps) {
          const oldest = windows.keys().next().value
          if (oldest === undefined) break
          windows.delete(oldest)
        }
        windows.set(ip, { count: 1, start: time })
        return true
      }
      window.count += 1
      return window.count <= MAX_REQUESTS_PER_MINUTE
    },
    size: (): number => windows.size
  }
}

interface RateLimitOptions {
  readonly enabled?: boolean
  readonly now?: () => number
}

/** Express middleware: 429 with Retry-After once an IP passes 100 requests in a minute. */
export const rateLimit = ({
  enabled = limitsEnabled(),
  now
}: RateLimitOptions = {}) => {
  const limiter = createRateLimiter(now)
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!enabled || limiter.hit(req.ip ?? 'unknown')) {
      next()
      return
    }
    res.setHeader('retry-after', '60')
    res.status(429).json({ error: 'Too many requests. Try again in a minute.' })
  }
}

type Selections = SelectionSetNode['selections'][number]

/** Deepest nesting of fields under these selections, counting fragment spreads once. */
const depthOf = (
  selections: readonly Selections[],
  fragments: ReadonlyMap<string, FragmentDefinitionNode>,
  seen: ReadonlySet<string>
): number => {
  let deepest = 0
  for (const selection of selections) {
    let depth = 0
    if (selection.kind === 'Field') {
      depth =
        1 +
        (selection.selectionSet === undefined
          ? 0
          : depthOf(selection.selectionSet.selections, fragments, seen))
    } else if (selection.kind === 'InlineFragment') {
      depth = depthOf(selection.selectionSet.selections, fragments, seen)
    } else if (!seen.has(selection.name.value)) {
      const fragment = fragments.get(selection.name.value)
      if (fragment !== undefined)
        depth = depthOf(
          fragment.selectionSet.selections,
          fragments,
          new Set([...seen, selection.name.value])
        )
    }
    deepest = Math.max(deepest, depth)
  }
  return deepest
}

/** GraphQL validation rule refusing operations nested deeper than `maxDepth`. */
export const depthLimitRule =
  (maxDepth: number = MAX_QUERY_DEPTH): ValidationRule =>
  (context): ASTVisitor => ({
    OperationDefinition(operation) {
      const fragments = new Map<string, FragmentDefinitionNode>()
      for (const definition of context.getDocument().definitions)
        if (definition.kind === 'FragmentDefinition')
          fragments.set(definition.name.value, definition)
      const depth = depthOf(
        operation.selectionSet.selections,
        fragments,
        new Set()
      )
      if (depth > maxDepth)
        context.reportError(
          new GraphQLError(
            `Query is too deep: ${depth} levels, the limit is ${maxDepth}.`
          )
        )
    }
  })

/** Validation rules for Apollo: the depth limit when RATE_LIMIT=on, else none. */
export const limitValidationRules = (
  enabled: boolean = limitsEnabled()
): ValidationRule[] => (enabled ? [depthLimitRule()] : [])
