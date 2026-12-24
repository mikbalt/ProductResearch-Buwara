-- Local development only (runs on `npm run db:reset`). One demo product; nothing
-- in the app depends on it.
with demo as (
  insert into public.products (slug, name, description, survey_open)
  values ('demo-product', 'Demo product',
          'A made-up product for local testing. Replace it with your own.', true)
  returning id
)
insert into public.questions (product_id, position, type, prompt, options, required)
select demo.id, q.position, q.type::public.question_type, q.prompt, q.options, q.required
from demo, (values
  (0, 'choice', 'Would you use this?', array['Yes', 'Maybe', 'No'], true),
  (1, 'checkbox', 'Where would you use it?', array['Home', 'Work', 'Travel'], false),
  (2, 'scale', 'How interested are you?', array[]::text[], true),
  (3, 'number', 'What price (Rp) would you expect?', array[]::text[], false),
  (4, 'text', 'What would you change?', array[]::text[], false)
) as q (position, type, prompt, options, required);
