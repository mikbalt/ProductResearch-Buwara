-- submit_response() checked the trimmed length of a text but stored it untrimmed,
-- so padding got past the limit. Enforce it on what is actually stored.
alter table public.answers
  add constraint answers_value_size check (
    case when jsonb_typeof(value) = 'string'
      then length(value #>> '{}') <= 2000 and (value #>> '{}') ~ '\S'
      else length(value::text) <= 10000
    end
  );

-- The admin can remove test answers and spam. Answers go with their response, and
-- once a product has none left its questions unlock.
grant delete on public.responses to authenticated;
create policy "admin deletes responses" on public.responses
  for delete to authenticated using (public.is_admin());
