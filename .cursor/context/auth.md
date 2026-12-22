# Auth

Optional. Shopping and hearts do not require it.

Client: `utils/auth/AuthContext.tsx`, `hooks/useAuth.ts`. The JWT is `localStorage` key `id_token`. `authHeaders` in `App.tsx` sends `Bearer` when that key is set.

Screens: `pages/Admin/Login.tsx`, `Signup.tsx`. Styles: `pages/Admin/auth.css`.

Firebase Auth (docs/AUTH.md): when `VITE_FIREBASE_*` is set the web app signs in through Firebase and sends its ID token; the server (`context.ts`) accepts that or the legacy JWT. `findOrCreateUserByFirebase` (`datasources/firebaseUser.ts`) maps a Firebase uid to the Postgres user (by uid, then imported public id, then verified email).

Server: `server/src/utils/auth.ts` checks the legacy bearer JWT. `requireUser.ts` guards resolvers that need a user. Password hashing is bcrypt 6. Tokens are jsonwebtoken 9.

Monetization is donation-only (see `docs/monetization.md`); all features are free with no paywalls or paid tiers.

Saved recipes in Postgres (`saved_recipes`) are separate from device hearts. The Saved page reads hearts, not `getSavedRecipes`.
