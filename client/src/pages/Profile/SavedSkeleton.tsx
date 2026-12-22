/*
 * Placeholder rows while the saved recipes load (A.17). The pulse only runs when motion is
 * allowed, and the global reduced-motion rule (#223) is the safety net. It also covers the
 * API's cold start on the free tier, which can take up to a minute.
 */
import type { FC } from 'react'

const ROWS = [0, 1, 2]

export const SavedSkeleton: FC<{ label: string }> = ({ label }) => (
  <div className="flex flex-col gap-2">
    <p
      role="status"
      className="m-0 text-sm text-text-secondary"
    >
      {label}
    </p>
    {ROWS.map((row) => (
      <div
        key={row}
        aria-hidden="true"
        data-testid="saved-skeleton-row"
        className="h-5 w-2/3 rounded-control bg-chip-active motion-safe:animate-pulse"
      />
    ))}
  </div>
)
