-- Buwara product research: schema, access rules and the two public entry points.
--
-- Who can do what (PRD section 3):
--   anyone  list products and images (while the collage is public), open a survey
--           by its link, submit answers. All writes go through submit_response().
--   admin   everything. An admin is a user listed in public.admins; being signed
--           in is not enough.

create type public.question_type as enum ('choice', 'checkbox', 'scale', 'text', 'number');
create type public.decision as enum ('research', 'go', 'stopped');

create table public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade
);

-- Single row. THE COLLAGE SWITCH: to make the collage admin-only, run
--   update public.app_settings set collage_public = false;
create table public.app_settings (
  id boolean primary key default true check (id),
  collage_public boolean not null default true
);
insert into public.app_settings default values;

create table public.products (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) <= 80),
  name text not null check (length(btrim(name)) between 1 and 120),
  description text not null default '' check (length(description) <= 5000),
  survey_open boolean not null default false,
  created_at timestamptz not null default now()
);

-- Kept apart from products so the public can never read it.
create table public.product_decisions (
  product_id uuid primary key references public.products (id) on delete cascade,
  decision public.decision not null default 'research'
);

create table public.product_images (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  path text not null unique,
  position int not null
);
create index on public.product_images (product_id, position);

create table public.questions (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  position int not null,
  type public.question_type not null,
  prompt text not null check (length(btrim(prompt)) between 1 and 500),
  options text[] not null default '{}',
  required boolean not null default false,
  check (
    case when type in ('choice', 'checkbox')
      then cardinality(options) between 2 and 20
      else cardinality(options) = 0
    end
  )
);
create index on public.questions (product_id, position);

create table public.responses (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  name text check (length(name) <= 100),
  created_at timestamptz not null default now()
);
create index on public.responses (product_id, created_at);

create table public.answers (
  response_id uuid not null references public.responses (id) on delete cascade,
  question_id uuid not null references public.questions (id) on delete cascade,
  value jsonb not null,
  primary key (response_id, question_id)
);
create index on public.answers (question_id);

-- ---------------------------------------------------------------- helpers

create function public.is_admin() returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.admins where user_id = (select auth.uid()));
$$;

create function public.collage_is_public() returns boolean
language sql stable security definer set search_path = ''
as $$
  select collage_public from public.app_settings;
$$;

-- ---------------------------------------------------------------- rules

create function public.limit_product_images() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  -- Lock the product so two uploads cannot both see "4 images".
  perform 1 from public.products where id = new.product_id for update;
  if (select count(*) from public.product_images
      where product_id = new.product_id and id <> new.id) >= 5 then
    raise exception 'A product can have at most 5 images';
  end if;
  return new;
end;
$$;

create trigger limit_product_images
  before insert or update of product_id on public.product_images
  for each row execute function public.limit_product_images();

create function public.lock_answered_questions() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  target uuid;
begin
  if tg_op = 'DELETE' then target := old.product_id; else target := new.product_id; end if;

  -- Waits for in-flight submissions (they hold a share lock on the product).
  -- No row means the product itself is being deleted, which may cascade.
  perform 1 from public.products where id = target for update;
  if found and exists (
    select 1 from public.responses
    where product_id = target or (tg_op = 'UPDATE' and product_id = old.product_id)
  ) then
    raise exception 'Questions are locked because this product already has answers';
  end if;

  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;

create trigger lock_answered_questions
  before insert or update or delete on public.questions
  for each row execute function public.lock_answered_questions();

-- Swap a question with its neighbour (p_delta -1 = up, 1 = down). Runs as the
-- caller, so row level security and the lock above both apply.
create function public.move_question(p_question_id uuid, p_delta int) returns void
language plpgsql security invoker set search_path = ''
as $$
declare
  ids uuid[];
  from_index int;
  to_index int;
begin
  select array_agg(q.id order by q.position, q.id) into ids
  from public.questions q
  where q.product_id = (select product_id from public.questions where id = p_question_id);

  from_index := array_position(ids, p_question_id);
  to_index := from_index + sign(p_delta)::int;
  if from_index is null or to_index < 1 or to_index > cardinality(ids) then return; end if;

  ids[from_index] := ids[to_index];
  ids[to_index] := p_question_id;

  update public.questions q
  set position = t.ord - 1
  from unnest(ids) with ordinality as t (id, ord)
  where q.id = t.id;
end;
$$;

-- ---------------------------------------------------------------- public entry points

-- Everything the respondent page needs for one link. Works whether or not the
-- collage is public. Returns null for an unknown link.
create function public.get_survey(p_slug text) returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
    'name', p.name,
    'description', p.description,
    'survey_open', p.survey_open,
    'images', coalesce((
      select jsonb_agg(i.path order by i.position, i.id)
      from public.product_images i where i.product_id = p.id), '[]'::jsonb),
    'questions', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', q.id, 'type', q.type, 'prompt', q.prompt,
        'options', q.options, 'required', q.required) order by q.position, q.id)
      from public.questions q where q.product_id = p.id and p.survey_open), '[]'::jsonb)
  )
  from public.products p
  where p.slug = p_slug;
$$;

-- The only way an answer gets into the database. All or nothing.
-- p_answers: {"<question id>": value}
create function public.submit_response(p_slug text, p_name text, p_answers jsonb) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  product public.products;
  question public.questions;
  answer jsonb;
  valid boolean;
  new_response uuid;
begin
  select * into product from public.products where slug = p_slug for share;
  if not found or not product.survey_open then
    raise exception 'This survey is closed';
  end if;
  if p_answers is null or jsonb_typeof(p_answers) <> 'object' or p_answers = '{}'::jsonb then
    raise exception 'No answers were given';
  end if;
  if length(btrim(p_name)) > 100 then
    raise exception 'Name is too long';
  end if;
  if exists (
    select 1 from jsonb_object_keys(p_answers) as k
    where not exists (
      select 1 from public.questions q where q.product_id = product.id and q.id::text = k)
  ) then
    raise exception 'Unknown question';
  end if;

  insert into public.responses (product_id, name)
  values (product.id, nullif(btrim(p_name), ''))
  returning id into new_response;

  for question in select * from public.questions where product_id = product.id loop
    answer := p_answers -> question.id::text;
    if answer is null then
      if question.required then
        raise exception 'Please answer: %', question.prompt;
      end if;
      continue;
    end if;

    -- CASE, not AND: it guarantees the type is checked before the value is cast.
    valid := case question.type
      when 'choice' then
        jsonb_typeof(answer) = 'string' and (answer #>> '{}') = any (question.options)
      when 'checkbox' then
        case when jsonb_typeof(answer) <> 'array' then false
        else
          jsonb_array_length(answer) > 0
          and (select bool_and(jsonb_typeof(e) = 'string' and (e #>> '{}') = any (question.options))
               from jsonb_array_elements(answer) as e)
          and (select count(distinct e) from jsonb_array_elements(answer) as e)
              = jsonb_array_length(answer)
        end
      when 'scale' then
        case when jsonb_typeof(answer) <> 'number' then false
        else (answer #>> '{}')::numeric in (1, 2, 3, 4, 5) end
      when 'text' then
        case when jsonb_typeof(answer) <> 'string' then false
        else length(btrim(answer #>> '{}')) between 1 and 2000 end
      when 'number' then
        case when jsonb_typeof(answer) <> 'number' then false
        else abs((answer #>> '{}')::numeric) <= 1e15 end
    end;

    if valid is not true then
      raise exception 'Invalid answer for: %', question.prompt;
    end if;

    insert into public.answers (response_id, question_id, value)
    values (new_response, question.id, answer);
  end loop;
end;
$$;

-- ---------------------------------------------------------------- privileges and RLS

-- Start from nothing, then grant what is used. RLS below narrows it further.
revoke all on all tables in schema public from anon, authenticated;
revoke execute on all functions in schema public from public, anon, authenticated;

grant select on public.products, public.product_images, public.questions, public.app_settings
  to anon, authenticated;
grant insert, update, delete on public.products, public.product_images, public.questions
  to authenticated;
grant select, insert, update, delete on public.product_decisions to authenticated;
grant select on public.responses, public.answers, public.admins to authenticated;
grant update on public.app_settings to authenticated;

-- service_role is for local scripts and tests only; the app never uses it.
grant all on all tables in schema public to service_role;

grant execute on function public.is_admin(), public.collage_is_public(), public.get_survey(text),
  public.submit_response(text, text, jsonb) to anon, authenticated;
grant execute on function public.move_question(uuid, int) to authenticated;

alter table public.admins enable row level security;
alter table public.app_settings enable row level security;
alter table public.products enable row level security;
alter table public.product_decisions enable row level security;
alter table public.product_images enable row level security;
alter table public.questions enable row level security;
alter table public.responses enable row level security;
alter table public.answers enable row level security;

create policy "admin manages products" on public.products
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "public collage: products" on public.products
  for select to anon, authenticated using (public.collage_is_public());

create policy "admin manages images" on public.product_images
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "public collage: images" on public.product_images
  for select to anon, authenticated using (public.collage_is_public());

create policy "admin manages questions" on public.questions
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "admin manages decisions" on public.product_decisions
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "admin reads responses" on public.responses
  for select to authenticated using (public.is_admin());
create policy "admin reads answers" on public.answers
  for select to authenticated using (public.is_admin());
create policy "admin reads admins" on public.admins
  for select to authenticated using (public.is_admin());

create policy "anyone reads settings" on public.app_settings
  for select to anon, authenticated using (true);
create policy "admin updates settings" on public.app_settings
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

-- ---------------------------------------------------------------- image storage

-- Public bucket: image URLs work on survey links without a login. Listing,
-- uploading and deleting are admin only.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('product-images', 'product-images', true, 5242880,
        array['image/jpeg', 'image/png', 'image/webp', 'image/gif']);

create policy "admin manages product images" on storage.objects
  for all to authenticated
  using (bucket_id = 'product-images' and public.is_admin())
  with check (bucket_id = 'product-images' and public.is_admin());
