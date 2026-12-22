/*
 * Voice commands for search, add and navigation (A.15): a settled transcript becomes one
 * command. "add" finds its ingredient the way the War room hears speech (#207).
 */
import type { LibraryIngredient } from '../../types/library'
import { catalogue } from '../library/recipeLibrary'
import { captureSpoken } from '../warroom/spoken'

export type VoiceCommand =
  | { readonly kind: 'add'; readonly term: string }
  | { readonly kind: 'search'; readonly term: string }
  | { readonly kind: 'navigate'; readonly to: string }
  | { readonly kind: 'unknown'; readonly text: string }

/** Where "go to", "open" or "show" can take you: the bottom tabs (#227). */
const PLACES: Readonly<Record<string, string>> = {
  explore: '/#explore',
  inventory: '/#inventory',
  cook: '/#cook',
  profile: '/profile'
}

/** Lower case, without the sentence marks a recogniser adds. */
const clean = (text: string): string =>
  text
    .toLowerCase()
    .replace(/[.!?,;。、]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

export const parseCommand = (transcript: string): VoiceCommand => {
  const text = clean(transcript)
  const unknown: VoiceCommand = { kind: 'unknown', text }
  const add = /^add (.+)$/.exec(text)
  if (add?.[1] !== undefined) return { kind: 'add', term: add[1] }
  const search = /^(?:search for|search|find) (.+)$/.exec(text)
  if (search?.[1] !== undefined) return { kind: 'search', term: search[1] }
  const go = /^(?:go to|open|show) (?:the )?(.+)$/.exec(text)
  if (go?.[1] !== undefined) {
    const to = PLACES[go[1]]
    return to === undefined ? unknown : { kind: 'navigate', to }
  }
  return unknown
}

export interface CommandActions {
  readonly add: (item: LibraryIngredient) => void
  readonly search: (term: string) => void
  readonly navigate: (to: string) => void
}

export type CommandResult =
  | { readonly kind: 'add'; readonly name: string }
  | { readonly kind: 'search'; readonly term: string }
  | { readonly kind: 'navigate'; readonly to: string }
  | { readonly kind: 'notFound'; readonly term: string }
  | { readonly kind: 'unknown'; readonly text: string }

/** Parses a transcript and does what it asks; reports what happened. */
export const commandFor = (
  transcript: string,
  actions: CommandActions,
  items: readonly LibraryIngredient[] = catalogue
): CommandResult => {
  const command = parseCommand(transcript)
  switch (command.kind) {
    case 'add': {
      const item = captureSpoken(command.term, items)[0]?.item ?? null
      if (item === null) return { kind: 'notFound', term: command.term }
      actions.add(item)
      return { kind: 'add', name: item.name }
    }
    case 'search':
      actions.search(command.term)
      actions.navigate('/#explore')
      return { kind: 'search', term: command.term }
    case 'navigate':
      actions.navigate(command.to)
      return command
    case 'unknown':
      return command
  }
}
