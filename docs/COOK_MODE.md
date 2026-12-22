# Cook mode (A.2)

Behind the `cookmode` feature flag, off by default. `?flags=cookmode` turns it on for this device (see `client/src/utils/flags/flags.ts` for how flags work); `?flags=` turns every flag off.

Plan: `plans/Ingre_recommendations_feasibility_hobby_MVP_refined_261214.md`, section A.2.

## What a person sees

With the flag on, an open recipe's Method has an "Open cook mode" link to `/cook/:id` (the library recipe's id). Cook mode is a full-screen dialog:

- One step at a time in large type, "Step 2 of 5", and large Previous, Repeat and Next buttons at the bottom (thumb reach, 64 px high). Previous and Next stop at the ends.
- The screen is kept on with the Screen Wake Lock API. The browser lets go whenever the page is hidden, so it is asked again when the page comes back. Where the browser has no wake lock (or refuses) a line says the screen may turn off.
- "Start voice commands" turns on the browser's own speech recognition (Web Speech API). Only then does the browser ask for the microphone. Saying "next", "previous" or "repeat" does what the button does. Two different commands in one phrase are ignored. Without speech recognition the page says so and the buttons do everything.
- "Repeat" stays on the step and announces it again to a screen reader. It does not speak aloud.
- Escape or "Close cook mode" goes back to the list.

## Offline

The recipe comes from the data bundled in the app, so opening cook mode makes no network request. Once the app has loaded it keeps working offline. Starting the app cold while offline needs the service worker from plan item A.11. Chrome's speech recognition may itself need the network; the buttons never do.

## In the code

- `client/src/pages/Cook/`: `CookPage` (the route and the flag) and `CookMode` (the view).
- `client/src/utils/cook/`: `commands.ts` (the three words), `steps.ts` (the reducer), `useWakeLock.ts`, `useCookVoice.ts` (on top of the existing `utils/voice/speech.ts` Web Speech engine).
- Wired in `client/src/App.tsx` and `client/src/pages/List/RecipeRows.tsx` (`Method`).

## Not in this change

- No on-device speech model (the plan names the Web Speech API), so Firefox gets buttons only.
- Commands are English only; the recogniser listens for English (en-AU) in every locale.
- No ingredients panel, timers or portion scaling.

Run the tests: `cd client && npm test -- --testPathPatterns=cook`.
