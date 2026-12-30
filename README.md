# ingre

![https://react.dev](https://img.shields.io/badge/-React-blueviolet) ![https://www.apollographql.com](https://img.shields.io/badge/-Apollo_GraphQL-blueviolet) ![https://www.postgresql.org](https://img.shields.io/badge/-PostgreSQL-blue) ![https://expressjs.com+](https://img.shields.io/badge/-Express-blue) ![https://jwt.io](https://img.shields.io/badge/-JWT_Token-blue) ![./LICENSE](https://img.shields.io/badge/-MIT-gray)

_Recipes have traditionally been based on ingredients. We take the opposite approach and make ingredients from recipes._

[Website](https://ingre.vercel.app/)

## Hosting

- Frontend (Vite + React): [Vercel](https://ingre.vercel.app/), deployed from `main`, with a preview for each pull request.
- Backend (Express + Apollo GraphQL): [Render](https://ingre-backend.onrender.com/graphql). It uses the free tier, so the first request after it has been idle can take around 30 seconds.
- Database: PostgreSQL (`pg`, SQL migrations in `server/migrations`).

### Free-tier cold starts (B.1)

Render's free tier puts the API to sleep after a period without traffic. The next request then
waits while it wakes up, which usually takes about 30 to 60 seconds. This is expected on the free
tier, and the locked plan decisions accept it rather than paying for an always-on server.

- `GET /health` returns `200` with `{"status":"ok"}` once the API is listening (it only listens after
  the database is ready). A host can use it as its health check.
- With the `coldstart` flag on (turned on in Profile, under Settings, Features), if any GraphQL request is still waiting after
  3 seconds the app shows "Waking up the server. The first request after it has been idle can take
  about a minute." with a spinner, and hides it when the request finishes. With the flag off, each
  screen keeps its usual loading text.

## Native iOS app (#195)

Phone only, matching the web app below 576px: Explore (open when the list is empty), then Ingredients, then Recipes with Extra underneath. No sheets. The catalogue is copied from `client/src/data` and is not edited in `ios/`.

```sh
node scripts/copy-native-library.mjs
```

iOS: Swift 6 and SwiftUI, iOS 17 or later. The wording and list rules live in `ios/IngreCore` (`swift test` in that folder). The app project is generated, not hand-edited:

```sh
brew install xcodegen
cd ios && xcodegen generate
open Ingre.xcodeproj
```

`npm test` is still only the web app.

## Free-tier limits, cost and backups (B.20)

- **Vercel (frontend):** Hobby plan, free. Serves the static build and a preview for each pull request.
- **Render (backend):** free tier. The service sleeps when idle, so the first request after that can take around 30 seconds to a minute. There is no paid monitoring or always-on add-on.
- **Database:** PostgreSQL. The plan doc names Supabase's free tier; this repo connects with `DATABASE_URL`, so any free Postgres host works. Free tiers usually limit storage and may pause idle databases.
- **Cost:** everything is free. Donations only; no paid APIs or add-ons.
- **Scaling:** one small API instance and one database are enough for a hobby app. Catalogue reads are small; polling (no WebSockets) keeps connections short.
- **Backups and restore:** see [docs/BACKUP_RESTORE.md](docs/BACKUP_RESTORE.md). Back up with `server/scripts/backup.sh` before migrations.

## Feature flags

Every feature flag is off by default. [docs/FEATURE_FLAGS.md](docs/FEATURE_FLAGS.md) lists all 23 client flags and the server flags (`FEATURE_FLAGS` and the `featureFlags` query), what each one turns on, and what it needs before it is turned on for everyone.
