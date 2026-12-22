/* Cook mode (A.2): the words that move through the steps. Only these three, in English. */

export type CookCommand = 'next' | 'previous' | 'repeat'

const COMMANDS: readonly CookCommand[] = ['next', 'previous', 'repeat']

/** The one command said in a phrase; nothing when there is none or when two different ones are. */
export const parseCommand = (text: string): CookCommand | null => {
  const words = text.toLowerCase().split(/[^a-z]+/)
  const said = COMMANDS.filter((command) => words.includes(command))
  const [only, ...others] = said
  return only !== undefined && others.length === 0 ? only : null
}
