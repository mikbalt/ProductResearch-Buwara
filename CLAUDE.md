@AGENTS.md

# Buwara product research

A product research website and product collage: each product gets its own survey link, and the
admin reads the results and decides Research, Go or Stopped. `README.md` has setup detail.

PRD (Linear, project BUWARA, team TAQ):
https://linear.app/taqyudin/document/prd-product-research-website-and-collage-b40e935cbcb9
v1 is PRD section 4. Section 5 items are "later, if needed".

## Stack and layout

Next.js (App Router, TypeScript, `src/proxy.ts`), Supabase (Postgres with RLS, Storage, Auth), Vercel.
One shared admin account; being signed in is not enough, the user must be in `public.admins`.
Images go in the `product-images` Storage bucket.

| Path | Holds |
| --- | --- |
| `src/app` | pages: `/` collage, `/s/[slug]` survey, `/login`, `/admin` |
| `src/app/fonts`, `public/images` | Forta font (SIL OFL), logos and illustrations; not used by any page yet |
| `src/components`, `src/lib` | UI pieces; helpers, types, Supabase clients (`src/lib/supabase`) |
| `supabase/migrations`, `supabase/seed.sql` | schema and access rules; local demo data |
| `tests` | Vitest, including access-rule tests against the local database |
| `scripts` | `create-admin.mjs`, `dev-hosted.mjs` |

Assets: fonts go in `src/app/fonts/` and load with `next/font/local`; images go in `public/images/`,
are served at `/images/<path>` and work with `next/image` (anyone can open them).

## Environments

- **Local:** Docker, then `npx supabase start`. `npm run dev` reads `.env.local`.
- **Hosted dev:** `npm run dev:hosted`. `scripts/dev-hosted.mjs` loads `.env.hosted.local`.
  Do not use `node --env-file`: Next copies it into `NODE_OPTIONS`, which fails on Node 26.
- **Production:** https://product-research-bybuwara.vercel.app, built by Vercel from the
  `production` branch of `mikbalt/ProductResearch-Buwara` (a **public** GitHub repo).
  `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` are inlined at build time:
  after changing them in Vercel, redeploy.
- **Supabase hosted:** project "Mokha's Project", ref `bhalxdedelsnrfrpxtkh`
  (https://bhalxdedelsnrfrpxtkh.supabase.co). Signups off, Site URL = the Vercel URL,
  redirect URL `http://localhost:3000/**`.

### New PC setup

1. Install Node 22 or newer and Docker.
2. Clone, then `npm install`.
3. Set the repo-local git identity (see Git rules).
4. Copy `.env.example` to `.env.local` (local values from `npx supabase status`) and to
   `.env.hosted.local` (URL and publishable key from the Supabase dashboard). Never commit them.
5. `npx supabase login`, then `npx supabase link --project-ref bhalxdedelsnrfrpxtkh`.

Never put the service role key or a password in a file or a commit.

## Database changes

1. `npx supabase migration new <name>`. Do not edit migrations already pushed.
2. Test locally: `npm run db:reset`, then `npm test`.
3. Before anything reaches hosted: `npx supabase db push --dry-run`, get the owner's OK, then push.

**Never run `supabase config push` with `supabase/config.jsonc` as it stands.** It holds local
values and would overwrite hosted auth and pooler settings (Site URL to 127.0.0.1, email
confirmation off, MFA off, and more). Change hosted auth settings in the dashboard.

## Git rules

- Author and committer: `mokhataq <ikbaltaqyudin@gmail.com>`. On each new PC:
  `git config user.name mokhataq && git config user.email ikbaltaqyudin@gmail.com`
- No `Co-Authored-By` or any AI attribution in commits or PRs.
- Normal push to `main`. No force push without the owner's OK.

## Branches and releases

- `main` is development. Vercel only makes protected preview deployments from it.
- `production` is the live site. The owner sets it as Vercel's Production Branch.
- Release only when the owner asks, as a fast-forward with no force:
  `git fetch origin && git push origin main:production`, then check that the live site
  deployed and `/` and `/login` work. Never push to `production` otherwise.

## Checks before push

```sh
npm run lint
npm run typecheck
npm test          # needs local Supabase running
npm run build
```

## Known limits

- One person can submit more than once.
- A product's questions lock after its first answer; delete all its responses to unlock.
- There is no delete-product button.
- Product image URLs are public, even when the collage is set to admin only.
- A free Supabase project pauses after a week idle.
- Vercel Hobby is for non-commercial use only.

## Open decisions

- Which product is tested first.
- The collage is public and read only by default. To make it admin only:
  `update public.app_settings set collage_public = false;`
