# Performance budgets (D.16)

Documented budgets for the web build, checked by `node scripts/check-bundle-budget.mjs` after `npm run build` in `client/`. The check fails (exit 1) when a budget is exceeded, so a regression shows up as a failed step.

## Budgets

| What | Budget (gzip) | How it is measured |
| --- | --- | --- |
| Entry JavaScript (`assets/index-*.js` loaded by `build/index.html`) | 195,000 bytes | gzip level 9 with Node's `zlib` |
| Entry CSS (`assets/index-*.css` loaded by `build/index.html`) | 11,485 bytes | gzip level 9 with Node's `zlib` |

The entry JS budget locks in the post-#419 code-splitting win (~173 KB gzip actual on 22 December 2026, ~12.6% headroom; previously 407,500 bytes before route/panel splitting, original D.16 baseline on 16 December 2026 was 400,575 / 11,106 bytes). They are a baseline, not a target: any growth fails the check until the budget is raised on purpose. The values live in `scripts/bundle-budget.json`; a test keeps this table the same.

The command-line `gzip -9` gives slightly smaller numbers for the same files (398,774 and 10,926 bytes), because of its header. The check and the budgets use Node's `zlib`.

## Not covered

- **Lighthouse CI** is not set up. Lighthouse measures load timing (such as Largest Contentful Paint) in a browser; this check only measures download size.
- Lazy-loaded chunks (for example the transformers and purchases chunks), fonts, images and the catalogue data files are not budgeted.
- iOS and Android app size and start-up time are not budgeted.
- Timing budgets (LCP, INP, CLS) are not set.

## Running it

```
cd client && npm run build && cd ..
node scripts/check-bundle-budget.mjs
node --test scripts/__tests__/bundleBudget.test.mjs
```
