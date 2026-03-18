# Marine Species Trivia Duel

Real-time trivia built on verified marine species data stored in Supabase. Players compete by identifying a species from an image or matching its scientific name, while the server keeps score, manages rooms, and serves authoritative questions.

## Prerequisites

- **Node.js 20+ and npm 11+** so the Next 16 runtime and Tailwind 4 tooling work correctly.
- **Supabase project** populated with the schema in `supabase/schema.sql` and the verified `species` data set (the file references the same PNGs we ship locally). You need the publishable and service-role keys from that project.
- **Assets**: copy the `flashcards_images_filtered` PNGs into `public/species` so `image_path` values (e.g., `/species/fish_39.png`) resolve at runtime. For example:
  ```bash
  mkdir -p public/species
  cp flashcards_images_filtered/*.png public/species/
  ```

## Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Create `.env.local` (this repo ignores `.env*`) and populate the variables listed below with the values for your Supabase project.
3. Start the dev server:
   ```bash
   npm run dev
   ```

## Required environment variables

The server and client both need access to the Supabase URL and publishable key, while server actions require the service-role key. Use these names in your `.env.local` or Vercel dashboard:

```
NEXT_PUBLIC_SUPABASE_URL=https://<your-project>.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY=sbpub_<your-publishable-key>
SUPABASE_SERVICE_ROLE_KEY=service_role_<your-service-role-key>
```

Keep the publishable key in the browser, but only load `SUPABASE_SERVICE_ROLE_KEY` within server-only code (API routes or actions). Do not commit it anywhere in the repo.

## Supabase schema

The project depends on the tables defined in `supabase/schema.sql`. Key tables are:

- `species` contains verified marine assets and metadata for question generation.
- `rooms`, `room_hosts`, `room_players`, `room_questions`, and `room_answers` orchestrate the trivia lifecycle and scoring.

Ensure your Supabase workspace has the same RLS policies and realtime publication as the schema file, because clients rely on `rooms` events and server actions for mutations.

## Local workflow

- `npm run dev` for iterative development.
- `npm run build` to verify production readiness.
- `npm run start` after a build to run the production server locally or in any Node environment.

## Deploying to Vercel

1. Create a Vercel project pointing to this repo branch.
2. In the project settings, add the same three environment variables listed above.
3. Confirm that the service-role key is marked as a build/production secret so it is never exposed client-side.
4. Deploy via the Vercel dashboard or `vercel --prod`; the build will run `npm run build`.
5. If you deploy via the automated script/tooling, make sure `.env*` files remain in `.gitignore` and the required secret values live only in Vercel or your CI secrets store.

## Security notes

- `SUPABASE_SERVICE_ROLE_KEY` grants full access to your Supabase project. Treat it as a high-risk secret and only reference it from server code (API routes or server actions). Do not prefix it with `NEXT_PUBLIC_`.
- The publishable key and URL are designed for browser use, so they can be embedded in client bundles.

