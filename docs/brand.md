# Brand voice and messaging guide (D.2)

How ingré speaks on the web, iOS and Android. This is a **draft that only collects decisions the owner has already made** (in `docs/DESIGN_PRINCIPLES.md` and `docs/TERMINOLOGY.md`) and the wording the web app uses today. Nothing here is new brand copy. Where there is no decision yet, it says so.

Every UI string lives in `client/src/i18n/locales/en.json`. The quoted strings below are checked against that file by `client/src/i18n/__tests__/brandGuide.test.ts`, so they cannot drift.

## Tone

Decided (see `docs/DESIGN_PRINCIPLES.md`, "Language"):

- Plain, precise English that translates well. No culinary jargon by default.
- Say what happens ("Add to list"), never how we feel about it ("Let's go!").
- Australian English (colour, capsicum, zucchini).
- Calm, exact, never in the way: casual precision with butler-style service.
- One primary name per ingredient; aliases are for search only (`docs/TERMINOLOGY.md`).

Not decided: a longer personality description, words to avoid, and how the voice differs on iOS and Android. See the open questions in the PR.

## Empty states

The web app's current wording. It says what is missing, then what to do about it.

| Key                 | String                                                                                                           |
| ------------------- | ---------------------------------------------------------------------------------------------------------------- |
| `ingredients.empty` | "Nothing on your list yet. Add recipes with Add recipe, or pantry items with Add pantry item."                       |
| `recipes.empty`     | "No recipes picked yet. Add some with Add recipe and they show here."                                              |
| `extra.empty`       | "Nothing extra yet. Add staples and anything else below."                                                        |
| `saved.empty`       | "No saved recipes yet. Sign in, open a recipe with its arrow, then tap its heart to save it. It will show here." |

Pattern in use (observed, not a new rule): "Nothing / No … yet." followed by the action to take.

## Errors

The web app's current wording. It says what failed, then what to try.

| Key                      | String                                           |
| ------------------------ | ------------------------------------------------ |
| `saved.failed`           | "Couldn't update your saved recipes. Try again." |
| `auth.loginFailed`       | "Couldn't log you in."                           |
| `auth.signupFailed`      | "Couldn't sign you up."                          |
| `warRoom.voice.noSpeech` | "Nothing was heard. Tap Talk and try again."     |

Pattern in use (observed, not a new rule): "Couldn't …" plus "Try again." where retrying can help. Errors are always words, never colour alone (see `client/src/styles/theme.css`).

## Tagline

**Not decided.** The repo has no tagline. The closest line is the package description, "Shopping app for the home cook" (`package.json`); the web page description is only "ingré". Whether to adopt that line, write another, or have none is the owner's call.

## Human review

**Not reviewed yet.** The owner (Leo) has not read or approved this guide. Reviewer and date go here once done:

- Reviewed by: _pending_
- Date: _pending_

## Where each platform reads it

- Web: `en.json` through `useT` or `translate`.
- iOS and Android: native apps have their own strings today. Whether they should share `en.json` (or a generated copy) is an open question.
