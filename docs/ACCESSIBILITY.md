# Accessibility and inclusive design standards (D.12)

One checklist shared by web, iOS and Android, so a change is checked the same way on every platform. It collects rules that are already written down in `AGENTS.md` (the Accessibility house rules and the Definition of done) and `docs/DESIGN_PRINCIPLES.md`. It adds no new standard.

The same checklist is in the pull request template (`.github/pull_request_template.md`). A test keeps the two copies the same.

## Shared accessibility checklist

- [ ] Meets WCAG 2.2 AA.
- [ ] Every control is a real button or link with an accessible name, and works by keyboard.
- [ ] Focus is visible on every control in the tab order.
- [ ] Colour is never the only cue; add text, an icon or a shape.
- [ ] New UI has a `jest-axe` check, and its keyboard path and accessible names are tested.
- [ ] Checked by hand with keyboard only and with VoiceOver (or TalkBack on Android).
- [ ] Motion stops or becomes instant under reduced motion.

## Where the automated checks are

| Platform | Check | Where |
| --- | --- | --- |
| Web (jsdom) | jest-axe on the Explore, list, login and signup screens | `client/src/pages/__tests__/screens.axe.test.tsx` |
| Web (real browser) | Playwright axe, keyboard and focus ring at 390 px and 1280 px | `automation/tests/a11y.spec.ts` |
| Web, more screens | jest-axe on Ideas, Profile, the bottom bar and the account menu; browser axe in light and dark | A.12, open PR #332 (not on main) |
| iOS | Xcode `performAccessibilityAudit()` on the phone page, largest Dynamic Type size | C.14, open PR #380 (not on main) |
| Android | none yet | none |

## Status

- The checklist is in this doc and the PR template.
- Web: the axe checks on main cover the screens listed above. The wider A.12 coverage is in open PR #332.
- iOS: the Xcode audit is in open PR #380, whose `ios-simulator` CI job failed; the cause has not been investigated.
- Android: no accessibility audit yet.

## Open (owner decisions)

- Which screens count as "key screens" on each platform.
- Whether "AA+" in the plan means anything above WCAG 2.2 AA.
- Whether Android gets an accessibility audit, and which tool.
