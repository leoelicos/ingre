# Photo scan (A.1)

Behind the `photoscan` feature flag, off by default. `?flags=photoscan` turns it on for this device (see `client/src/utils/flags/flags.ts` for how flags work); `?flags=` turns every flag off.

Plan: `plans/Ingre_recommendations_feasibility_hobby_MVP_refined_261214.md`, section A.1.

## What a person sees

In the Extra sheet ("+ Pantry Item"), a "Scan a photo" section:

1. "Take a photo" (opens the camera on a phone, `capture="environment"`) or "Choose a photo" (file picker, desktop and mobile). Both are `accept="image/*"`.
2. The first time, a plain question before anything is downloaded: the model is about 154 MB, downloaded once, then works offline. "Download and scan" or "Not now". The answer is remembered on the device (`ingre.photoscan.model`). The browser asks for the camera itself when the camera input is used.
3. A download progress bar, then up to five suggestions, each with "NN% match. Please confirm."
4. An editable list: rename, remove, or type more items. Nothing is added until "Add N items to Extra" is pressed.
5. Confirmed names that are in the catalogue go into Extra through the same `add` the rest of the sheet uses. Names not in the catalogue are named in the status line and not added.

Typing items always works, with or without a photo, and when the scan fails.

## How it works

- Model: CLIP ViT-B/32 (`Xenova/clip-vit-base-patch32`, MIT, 8-bit) through transformers.js (Apache-2.0, already a dependency for the voice model). It scores the photo against the catalogue's ingredient names ("a photo of tomatoes."), so every suggestion is something the app can add.
- The photo and the model stay on the device. No server, no paid vision API.
- Code: `client/src/utils/photoscan/` (`scan.ts` model, `suggest.ts` names to catalogue items, `consent.ts`), `client/src/components/PhotoScan/` (`PhotoScanPanel`, `ConfirmList`), wired in `client/src/pages/List/Extra.tsx`.

## Not in this change

- The optional Ollama path (`localhost:11434`). The plan allows it only after explicit permission and a setup guide; it is left for its own change.
- A live `getUserMedia` camera preview. The camera input covers phones; desktop uses the file picker.
- A server-side inventory mutation. Extra lives on the device in this app, so a confirmed item goes into Extra, not a GraphQL or Supabase call.

Run the tests: `cd client && npm test -- --testPathPatterns=photo` (Jest 30 renamed `--testPathPattern` to `--testPathPatterns`).
