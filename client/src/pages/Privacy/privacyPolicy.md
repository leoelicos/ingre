# ingré privacy policy (draft)

> **Draft for review. Not yet approved or published.** This draft was adapted from the [Basecamp open-source policies](https://github.com/basecamp/policies) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). It describes what ingré does on `main` as of 25 December 2026. The entity name, support email and effective date are filled in with temporary placeholders for now ("Ingre Entity", "info@ingre.com" and "2030"); they are not final and must be confirmed or replaced before launch. Other words in square brackets, such as `[OWNER: ...]`, are details the repository does not contain and the owner must fill in. It needs human (ideally legal) review before it is published or given to the App Store or Google Play.

*Last updated: 2030*

The privacy of your data — and it is your data, not ours! — is a big deal to us. In this policy, we lay out: what data we collect and why; how your data is handled; and your rights with respect to your data. We never sell your data: never have, never will.

ingré is a free recipe and shopping-list app for home cooks. It runs as a web app at [https://ingre.vercel.app](https://ingre.vercel.app) and as iOS and Android apps. ingré is operated by Ingre Entity. This policy applies to all of these apps and to the ingré server behind them.

This policy is split into sections:

* [What we collect and why](#what-we-collect-and-why)
* [What stays on your device](#what-stays-on-your-device)
* [Camera, microphone and notifications](#camera-microphone-and-notifications)
* [Cookies and analytics](#cookies-and-analytics)
* [When we access or disclose your information](#when-we-access-or-disclose-your-information)
* [Your rights with respect to your information](#your-rights-with-respect-to-your-information)
* [How we secure your data](#how-we-secure-your-data)
* [What happens when you delete content](#what-happens-when-you-delete-content)
* [Data retention](#data-retention)
* [Location of site and data](#location-of-site-and-data)
* [Children](#children)
* [Changes and questions](#changes-and-questions)

## What we collect and why

Our guiding principle is to collect only what we need. Here's what that means in practice:

### Identity and access

You can use most of ingré without an account. If you create an account on the web, sign-in is handled by Google Firebase Authentication, with an email address and password or with Google sign-in. Firebase keeps your email address and password, and we keep your email address, your name, and the Firebase account identifier that links your sign-in to your ingré account. The Android app, and the web app when Firebase is not configured, use ingré's own email-and-password sign-in instead; in that case your password is stored only as a bcrypt hash.

If passkeys are turned on, we store the passkey's public key and credential identifier, never your fingerprint, face or device PIN.

We'll never sell your personal information to third parties, and we won't use your name in marketing statements without your permission either.

### Your content

When you are signed in, we store on our servers the content you keep in your account so the app can show it back to you: recipes you save or create, your shopping list, your meal plan, inventory items saved to your account, and the addresses and results of recipe pages you ask us to import. If you join a household, the household's shared list is stored on our servers and can be seen and changed by everyone who has joined that household with its invite code.

The server also has storage for small files you upload, which is off unless it is turned on.

### Payments

ingré is free and supported by optional donations. There are no paid tiers or subscriptions, and ingré does not collect or store payment or billing information.

### Website interactions

In production, the web app loads Vercel Web Analytics, which counts page views. It is separate from the optional usage events described under [Cookies and analytics](#cookies-and-analytics). [OWNER: confirm what Vercel Web Analytics records and how long Vercel keeps it.]

### Security and abuse prevention

To protect the service, the server limits how many requests one IP address can make in a minute. It keeps those counts in memory only, for the length of the one-minute window. Our hosting providers may keep their own request logs.

## What stays on your device

A lot of ingré works only in your browser or on your device, and that data is not sent to us:

* Your language, appearance, layout and other display choices, feature flags you turned on for your device, and your shopping list copies, extras, crossed-off items and edits.
* Your expiry-aware pantry and your allergen and diet choices, your meal planner while you are signed out, war room history, household guest and people lists, and first-run state.
* Your signed-in session token, so you stay signed in, and a queue of changes waiting to sync.
* The iOS app's list, list widget snapshot, expiry reminders, items added with Siri or Shortcuts, and shared recipe links. The Android app keeps its sign-in token in the app's storage.
* The photo-scan and speech models, once you agree to download them, and your usage-event log and analytics choice.

Clearing your browser's site data, or deleting the app, removes this data.

## Camera, microphone and notifications

Some optional features use your device's camera or microphone. Your browser or device asks for your permission first, permission is optional, and each of them has a manual fallback such as typing.

* **Photo scan (web).** A photo you take or choose is analysed by a free model that runs on your device. The photo stays on your device and is not uploaded. The model is downloaded from Hugging Face only after you agree, and Hugging Face then sees your IP address as part of that download.
* **Voice (web).** Voice commands and dictation use your microphone. On-device speech recognition keeps audio on your device, after downloading a speech model from Hugging Face if needed. When your browser's built-in speech recognition is used instead, the browser may send audio to Google or Apple, under their privacy policies.
* **Barcode scan (iOS).** The camera is used only to scan a barcode, after you agree. The barcode number is looked up with Open Food Facts, which then sees your IP address.
* **Expiry reminders (iOS).** Notifications are scheduled on your device and only after you allow them.

## Cookies and analytics

ingré does not use advertising, ad networks or third-party ad trackers, and it sets no cookies of its own.

ingré keeps a small log of usage events in your browser, such as a recipe being added to your list. It holds no cookies and no identifiers and is not linked to your account. Two events keep a short piece of text you typed (an Explore search, or an item captured in the war room); that text stays on your device and is never sent.

Sending these events is **opt-in**. By default nothing is sent. Only when the analytics feature is on **and** you choose "Share" are new events sent to our server and stored without any user, account, IP address, cookie or device identifier. "Stop sharing" turns sending off again.

## When we access or disclose your information

**To provide the service.** We use a small number of service providers to run ingré: Vercel (web hosting), Render (server hosting), Neon (Postgres database), Google Firebase (sign-in on the web), and, only for the optional downloads and lookups above, Hugging Face and Open Food Facts.

**Recipe import.** When you paste a recipe page address, our server fetches that page so it can read the recipe. The site you pasted then sees a request from our server.

**Households.** People who join your household with its invite code can see and change the shared household list.

**Human access.** No ingré human looks at your content except for limited purposes with your permission, for example if an error needs manual fixing, or if required to respond to legal process.

**When required under applicable law.** We will disclose information only if compelled by valid legal process, and we will notify you before we do unless we are legally prohibited from doing so.

If ingré is acquired by or merges with another organisation, we'll notify you before any of your personal information is transferred or becomes subject to a different privacy policy.

## Your rights with respect to your information

We aim to apply the same data rights to everyone, wherever you live. Some of these rights include:

* **Right to Know.** You have the right to know what personal information is collected, used, shared or sold. This policy explains it.
* **Right of Access.** You have the right to access the personal information we hold about you.
* **Right to Correction.** You have the right to ask us to correct your personal information.
* **Right to Erasure / "To Be Forgotten".** You have the right to ask, subject to certain limitations under applicable law, that your personal information be erased.
* **Right to Portability.** You have the right to receive the personal information we hold about you in a portable form.
* **Right to Restrict Processing and Right to Object.** You have the right, in certain situations, to restrict or object to how your personal information is processed.
* **Right to Complain.** You have the right to complain to the appropriate privacy regulator. [OWNER: name the regulator(s), for example the OAIC in Australia, if applicable.]
* **Right to Non-Discrimination.** We will not treat you differently because you exercised your privacy rights.

**How to use these rights today.** You can see and change much of your content in the app, and delete individual recipes, list items, pantry items, meal plan entries and household items. You can delete your account yourself with "Delete account" on the Profile page, which removes your account and the data saved in it from our servers. ingré does **not** currently have a self-service "download all my data" button. To ask for access, a copy, correction or deletion of your account and its data, contact us at info@ingre.com. We may need to verify your identity before responding.

## How we secure your data

Data is encrypted with SSL/TLS when it travels between your device and our servers. Passwords are stored only as hashes, by Firebase or with bcrypt. The server checks ownership on every request so one account cannot read or change another's data. The database also has row-level security policies that limit each account's rows to that account; enforcement is a server setting that is off by default.

## What happens when you delete content

When you delete a recipe, list item, pantry item, meal plan entry or household item in the app, it is removed from the database straight away. Copies may remain in database backups until those backups expire. [OWNER: state how long backups are kept.]

## Data retention

We keep account information and your content for as long as your account exists, or as long as needed to provide the service. Anonymous usage events are not linked to an account. [OWNER: decide and state retention periods, including for deleted accounts and backups.]

## Location of site and data

ingré's web app is hosted by Vercel, its server by Render, and its database by Neon. [OWNER: state the regions where the server and database run.] If you live outside those regions, your information will be transferred to and stored in the regions where these providers operate.

## Children

[OWNER: decide and state the minimum age and how children's data is handled.]

## Changes and questions

We may update this policy as needed to reflect new practices or legal requirements. When we make a significant change, we will refresh the date at the top of this page.

Have any questions, comments, or concerns about this privacy policy, your data, or your rights? Please get in touch at info@ingre.com.

---

Adapted from the [Basecamp open-source policies](https://github.com/basecamp/policies) / [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
