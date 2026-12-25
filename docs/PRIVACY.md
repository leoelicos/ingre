# Privacy and trust messaging (D.17)

**This file is not a privacy policy and not legal text.** It is a record of where privacy and trust messaging stands for D.17. A privacy policy is legal text and the owner's to write or approve. A draft, adapted from the Basecamp open-source policies (CC BY 4.0), is in [`docs/PRIVACY_POLICY.md`](PRIVACY_POLICY.md); it is not approved, still has bracketed placeholders for owner details plus temporary placeholders for the entity, support email and effective date, and is shown, as a draft, on the public /privacy page, which is linked from Profile.

- Human review: not done
- Privacy policy link in the app: present

## Contextual disclosures

Disclosures already shown in the web app, quoted from `client/src/i18n/locales/en.json`:

| Where | Disclosure |
| --- | --- |
| War room voice, on-device recognition | "Recognised on this device. No audio leaves it." |
| War room voice, browser speech recognition | "Uses your browser’s speech recognition, which may send audio to Google or Apple." |
| War room voice, first use | "The first time, this downloads a {{size}} MB speech model. After that it works offline." |
| Ideas | "Type what you have, such as carrots and flour. Ideas come from a hand-curated pairing list on this device: no AI service is called and nothing you type leaves it." |

The three areas D.17 names:

- Camera disclosure: on main (A.1, PR #327). A.1 adds photo scanning with "The photo stays on this device. Nothing is uploaded." and asks before downloading its model.
- Inventory disclosure: on main (A.6, PR #335). A.6 keeps pantry expiry items in the browser's storage; its strings do not say where they are kept.
- Household disclosure: on main (A.3, PR #329). A.3's household list is kept on the server; its strings explain invite codes and refreshing, not who can see the list.

Whether inventory and household need a disclosure, and its wording, is the owner's decision.

## Related

- `docs/ANALYTICS.md` describes the local event log. The privacy note added there in D.6 (open PR #392) says it is not legal text and not reviewed.
- `ios/Ingre/PrivacyInfo.xcprivacy` is Apple's privacy manifest for the iOS app, not a user-facing policy.

A test (`client/src/utils/privacy/__tests__/privacyDoc.test.ts`) keeps this record in step with the code and the locale strings.
