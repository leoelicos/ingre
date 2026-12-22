## Summary

<!-- What changed and why. -->

## Design QA checklist

From the checklist in [docs/DESIGN_QA.md](../docs/DESIGN_QA.md). Tick what applies, or write N/A.

- [ ] Web: looked at screenshots of the changed screens at 390 px (mobile) and 1280 px (desktop), as `docs/MOBILE_CONSTRAINTS.md` asks.
- [ ] Web: checked the changed screens at 320 px wide, with no sideways scrolling or cut-off text.
- [ ] iOS: looked at a simulator screenshot of each changed iOS screen, or wrote N/A if no iOS screen changed.
- [ ] Compared web and iOS where both show the same thing, and noted any difference.
- [ ] Attached the screenshots, or the Vercel preview link, to this PR.

## Accessibility checklist

From the shared checklist in [docs/ACCESSIBILITY.md](../docs/ACCESSIBILITY.md). Tick what applies, or write N/A if the change has no UI.

- [ ] Meets WCAG 2.2 AA.
- [ ] Every control is a real button or link with an accessible name, and works by keyboard.
- [ ] Focus is visible on every control in the tab order.
- [ ] Colour is never the only cue; add text, an icon or a shape.
- [ ] New UI has a `jest-axe` check, and its keyboard path and accessible names are tested.
- [ ] Checked by hand with keyboard only and with VoiceOver (or TalkBack on Android).
- [ ] Motion stops or becomes instant under reduced motion.
