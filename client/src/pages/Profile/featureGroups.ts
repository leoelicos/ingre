import type { Flag } from '../../utils/flags/flags'

/*
 * Settings, Features tab: the feature flags grouped into sub-tabs, with a plain-English
 * name for each. The name and description are translated (`settings.flags.<flag>.*`).
 */

export const FEATURE_GROUPS = ['cooking', 'pantry', 'sync', 'extras'] as const
export type FeatureGroup = (typeof FEATURE_GROUPS)[number]

export const GROUPED_FLAGS: Readonly<Record<FeatureGroup, readonly Flag[]>> = {
  cooking: [
    'substitutions',
    'scaler',
    'cookwith',
    'cookmode',
    'nutrition',
    'recipeimport',
    'cards',
    'planner'
  ],
  pantry: ['expiry', 'export', 'household', 'photoscan'],
  sync: ['offlinesync', 'optimistic', 'events', 'coldstart'],
  extras: [
    'micro',
    'voicecommands',
    'help',
    'seasonal',
    'credits',
    'analytics',
    'brandhealth'
  ]
}
