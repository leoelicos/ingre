# Onboarding across platforms (D.7)

The plan asks for the same three questions and the same first-value action on every platform. This file records what each platform does today and the shared contract in `design/onboarding.json`. It adds no new product decisions.

Status: **Not reviewed yet.** Whether the native apps should copy the web flow is **not decided**; that is the owner's call.

## The contract (the web flow today)

Web is the reference (`docs/PARITY.md`), so the contract is what the web does:

1. **Landing**: a short page and a "Get started" button.
2. **Three questions** (`client/src/utils/tmd/tmd.ts`), each with its reason on screen and a Skip:
   - `guidance`: how much help do you want?
   - `diet`: do you follow a diet?
   - `avoid`: is there anything you avoid or are allergic to?
3. **First value**: Explore, where picking an ingredient gives a short suggestion and one tap adds it to the list.

Where the visitor got to is kept, so a reload resumes. `client/src/utils/firstRun/__tests__/onboardingContract.test.ts` checks the contract against the web code and its strings.

## Where each platform is today

| Platform | First run                                                                                                                                                        | Same three questions?                                        | First-value action |
| -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------ | ------------------ |
| Web      | Landing, three questions, then Explore                                                                                                                           | Yes (it is the contract)                                     | Explore            |
| iOS      | Not on `main`. Open PR #385 adds a three-step walkthrough (Pick recipes, Your shopping list, Add extras) behind a flag, with Skip. Its wording is a placeholder. | No: its three steps describe the app; they are not questions | Not defined        |
| Android  | None                                                                                                                                                             | No                                                           | Not defined        |

## What would make them match (not done)

- iOS: replace or add to its three info steps with the three questions, and end in the list or Explore screen. That changes #385's flow, so it needs the owner's decision first.
- Android: build a first-run flow. There is none.
- Both: the questions' answers (guidance, diet, avoid) have no effect on the native apps yet, because they have no guidance modes, diet filter or avoid list. Asking them without using them would be misleading.
