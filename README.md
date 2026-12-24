# Buwara product research

Test product ideas before prototyping. Each product has its own link with images, a
description and a questionnaire. The admin reads the results and decides Research, Go
or Stopped. All products also appear on one collage page.

Next.js (App Router, TypeScript) and Supabase (Postgres, Storage, Auth), for Vercel.

| Page | Who |
| --- | --- |
| `/` | Collage: images and descriptions, never results |
| `/s/<slug>` | Respondent page, the link you share |
| `/login` | Shared admin account |
| `/admin` | Products, open or close surveys, edit, results |

Screenshots of the main flow are in [docs/walkthrough](docs/walkthrough/README.md).

## Run it locally

You need Node 22 or newer and Docker.

```sh
npm install
npm run db:start                 # local Supabase; first run downloads images
npm run db:reset                 # applies migrations and seeds one demo product
cp .env.example .env.local       # paste the anon key from `npx supabase status`
ADMIN_EMAIL=admin@buwara.test ADMIN_PASSWORD='pick-a-long-one' npm run admin:create
npm run dev
```

## Switch between local and hosted

| Command | Database | Values come from |
| --- | --- | --- |
| `npm run dev` | local | `.env.local` |
| `npm run dev:hosted` | hosted | `.env.hosted.local`, which overrides `.env.local` |

Create `.env.hosted.local` (ignored by Git) with the project URL and publishable key from
Project Settings > API, under the two names in `.env.example`. To go back to local, stop
the server and run `npm run dev`. Next.js runs one dev server per folder, so stop one
before starting the other. `build` and `start` use `.env.local`.

## Checks

```sh
npm run lint
npm run typecheck
npm test          # needs the local Supabase running
npm run build
```

The tests create their own users and products on the **local** stack and remove them
afterwards. They cover what an anonymous or non-admin user can read and change, answer
validation, the question lock, and the statistics.

## Environment variables

| Variable | Used by |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | the app |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | the app (the anon or publishable key; safe in a browser) |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | `admin:create` against a cloud project only |

The app never needs the service role key. It bypasses every access rule, so do not add
it to Vercel or commit it.

## Create the Supabase project

1. Create a project at [supabase.com](https://supabase.com/dashboard).
2. Apply the schema:
   ```sh
   npx supabase login
   npx supabase link --project-ref <your-project-ref>
   npx supabase db push
   ```
   `db push` does not run `supabase/seed.sql`, so the cloud project starts empty.
3. **Turn off signups:** Authentication > Sign In / Providers > disable "Allow new users
   to sign up". The database already ignores non-admin accounts; this stops strangers
   creating them.
4. Create the shared admin account. Either:
   - Authentication > Users > Add user (tick auto confirm), then in the SQL editor:
     ```sql
     insert into public.admins (user_id)
     select id from auth.users where email = 'you@example.com';
     ```
   - or from your machine, with the URL and service role key from Project Settings:
     ```sh
     SUPABASE_URL=https://<ref>.supabase.co SUPABASE_SERVICE_ROLE_KEY=<key> \
     ADMIN_EMAIL=you@example.com ADMIN_PASSWORD='long password' npm run admin:create
     ```

## Deploy to Vercel

1. Push this repository to GitHub.
2. In Vercel, **Add New > Project** and import it. The Next.js defaults are correct.
3. Add `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` as environment
   variables, then deploy. They are baked in at build time, so redeploy after a change.

**Vercel Hobby is for non-commercial use only.** The rule is about purpose, not traffic.
Ask Vercel whether this research stage qualifies; if not, use the Pro plan or another host.

Free Supabase projects pause after a week without activity. Open the site and check it
works before you share a link. Plan limits can change.

## Defaults chosen for the PRD's open decisions

| Decision | Default | Change it |
| --- | --- | --- |
| Who sees the collage | Public, read only | `update public.app_settings set collage_public = false;` makes it admin only. Survey links keep working. |
| First product to test | None built in | Create it in `/admin`. `supabase/seed.sql` holds the local demo. |
| Vercel plan | Not decided | See above. |

Other choices you might want to change:

| Choice | Where |
| --- | --- |
| 5 images per product | the database trigger `limit_product_images`, and `MAX_IMAGES` in `src/lib/types.ts` |
| 5 MB per image; JPEG, PNG, WebP, GIF | the storage bucket in the migration |
| New questions are required by default | `src/components/question-form.tsx` |
| Times shown in Asia/Jakarta | `src/app/admin/products/[id]/results/page.tsx` |
| English interface | page text in `src/app` |

Once the schema is on a cloud project, change it with a new migration file, not by
editing the first one.

## Good to know

- **Questions lock after the first answer**, including your own test answer. Delete the
  test answers on the results page (open a response, then "Delete response"). Once a
  product has no responses its questions unlock. Deleting cannot be undone.
- **Submissions are unlimited.** There is no login to tell respondents apart, so one
  person can answer many times. Delete unwanted responses on the results page.
- Number answers are read the Indonesian way: `25.000` is twenty-five thousand and
  `25,5` is twenty-five and a half. The form shows how it read the number and refuses
  other formats such as `25.5`.
- The app has no button to delete a product, so research history is kept. To delete one,
  remove its row in `public.products` (answers go with it) and its folder in Storage.
- Image files are in a public bucket: anyone who has an image's URL can open it, even
  with the collage set to admin only. Listing and changing files is admin only.
- When the collage is admin only, anyone who has or guesses a survey link can still open
  it. Links come from the product name.
