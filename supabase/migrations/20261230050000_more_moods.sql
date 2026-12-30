-- =====================================================================
-- watch-log: five more moods
-- The first seven leaned positive; now there's room for a film I didn't
-- like, a love that didn't work out and a look back:
--   disappointment = hayal kırıklığı   boredom   = sıkıntı
--   longing        = özlem             hope      = umut
--   nostalgia      = nostalji
-- Colors and labels live in src/lib/moods.ts.
-- =====================================================================

alter table public.watch_entries drop constraint watch_entries_mood_check;
alter table public.watch_entries add constraint watch_entries_mood_check check (
  mood in ('melancholy', 'warmth', 'mystery', 'calm', 'joy', 'tension', 'uncanny',
           'disappointment', 'boredom', 'longing', 'hope', 'nostalgia')
);

-- A list can take any mood's color
alter table public.lists drop constraint lists_color_check;
alter table public.lists add constraint lists_color_check check (
  color in ('melancholy', 'warmth', 'mystery', 'calm', 'joy', 'tension', 'uncanny',
            'disappointment', 'boredom', 'longing', 'hope', 'nostalgia')
);

-- The activity log's Turkish labels: "Toy Story 5 eklendi (neşe)"
create or replace function public.mood_label(mood text) returns text
  language sql immutable
  as $$
    select case mood
      when 'melancholy' then 'hüzün'   when 'warmth' then 'sıcaklık'
      when 'mystery' then 'gizem'      when 'calm' then 'huzur'
      when 'joy' then 'neşe'           when 'tension' then 'gerilim'
      when 'uncanny' then 'tuhaflık'
      when 'disappointment' then 'hayal kırıklığı'
      when 'boredom' then 'sıkıntı'    when 'longing' then 'özlem'
      when 'hope' then 'umut'          when 'nostalgia' then 'nostalji'
      else null
    end
  $$;
