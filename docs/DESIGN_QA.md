# Design QA and cross-device review (D.19)

A checklist for reviewing how a change looks on web and iOS before it is merged. It builds on the mobile rules already in [`docs/MOBILE_CONSTRAINTS.md`](MOBILE_CONSTRAINTS.md), which ask for a check at 390 x 844 and 1280 and a look at the screenshot.

The same checklist is in the pull request template (`.github/pull_request_template.md`). A test keeps the two copies the same.

## Design QA checklist

- [ ] Web: looked at screenshots of the changed screens at 390 px (mobile) and 1280 px (desktop), as `docs/MOBILE_CONSTRAINTS.md` asks.
- [ ] Web: checked the changed screens at 320 px wide, with no sideways scrolling or cut-off text.
- [ ] iOS: looked at a simulator screenshot of each changed iOS screen, or wrote N/A if no iOS screen changed.
- [ ] Compared web and iOS where both show the same thing, and noted any difference.
- [ ] Attached the screenshots, or the Vercel preview link, to this PR.

## Notes

- 390 px and 1280 px are the widths `docs/MOBILE_CONSTRAINTS.md` names. 320 px is added as the narrowest common phone width; whether it should be required is an open question.
- Android is not in this checklist, because D.19 names web and iOS.
- D.12 (open PR #398) also adds a PR template, with an accessibility checklist. Whichever merges second needs to combine the two templates.
