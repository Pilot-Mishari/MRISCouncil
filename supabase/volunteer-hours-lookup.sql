-- Volunteer hours lookup for the public volunteering page.
--
-- The public page uses the anon key, which cannot read the students /
-- volunteer_hours tables directly (RLS). These two security-definer functions
-- expose only what the search needs:
--   1. search_volunteer_students(p_query) -> matching students + their total hours
--   2. volunteer_student_hours(p_student_id) -> hours per activity
--
-- Run this once in the Supabase SQL editor.

create or replace function public.search_volunteer_students(p_query text)
returns table (
  student_id uuid,
  full_name text,
  school_id text,
  class_name text,
  total_hours numeric
)
language sql
stable
security definer
set search_path = public
as $$
  select
    s.id,
    s.full_name::text,
    s.school_id::text,
    s.class_name::text,
    coalesce(sum(vh.hours), 0)::numeric as total_hours
  from public.students s
  left join public.volunteer_hours vh on vh.student_id = s.id
  where char_length(btrim(coalesce(p_query, ''))) >= 2
    and (
      s.full_name ilike '%' || btrim(p_query) || '%'
      or s.school_id ilike '%' || btrim(p_query) || '%'
      or s.id::text ilike '%' || btrim(p_query) || '%'
    )
  group by s.id, s.full_name, s.school_id, s.class_name
  order by (s.full_name ilike btrim(p_query) || '%') desc, s.full_name
  limit 10;
$$;

create or replace function public.volunteer_student_hours(p_student_id uuid)
returns table (
  activity text,
  served_on date,
  department_slug text,
  hours numeric
)
language sql
stable
security definer
set search_path = public
as $$
  select
    coalesce(nullif(btrim(vh.event), ''), 'Volunteer activity') as activity,
    vh.served_on,
    vh.department_slug::text,
    sum(vh.hours)::numeric as hours
  from public.volunteer_hours vh
  where vh.student_id = p_student_id
  group by 1, vh.served_on, vh.department_slug
  order by vh.served_on desc nulls last, 1;
$$;

revoke all on function public.search_volunteer_students(text) from public;
revoke all on function public.volunteer_student_hours(uuid) from public;

grant execute on function public.search_volunteer_students(text) to anon, authenticated;
grant execute on function public.volunteer_student_hours(uuid) to anon, authenticated;
