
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

-- Add a student who was logged under a different record or never added.
-- Student ID is optional. If the same student ID, or the same name + class,
-- already exists, it returns that student instead of creating a duplicate.
-- Without a student ID, a temporary code (TMP-XXXXXXXX) is saved until staff fix it.
--
-- Student ID is optional. Remove the check rule on students.school_id
-- (students_school_id_check) completely so the temporary code TMP-XXXXXXXX
-- is accepted. Class is still required by the add_volunteer_student function.
alter table public.students drop constraint if exists students_school_id_check;

drop function if exists public.add_volunteer_student(text, text);

create or replace function public.add_volunteer_student(p_full_name text, p_class_name text, p_school_id text default null)
returns table (
  student_id uuid,
  full_name text,
  school_id text,
  class_name text,
  total_hours numeric
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_name text := btrim(coalesce(p_full_name, ''));
  v_class text := btrim(coalesce(p_class_name, ''));
  v_school text := nullif(btrim(coalesce(p_school_id, '')), '');
  v_row public.students%rowtype;
begin
  if char_length(v_name) < 2 then
    raise exception 'Full name is required.';
  end if;
  if char_length(v_class) < 1 then
    raise exception 'Class is required.';
  end if;

  if v_school is not null then
    select * into v_row
    from public.students s
    where lower(btrim(s.school_id)) = lower(v_school)
    limit 1;
  end if;

  if v_row.id is null then
    select * into v_row
    from public.students s
    where lower(btrim(s.full_name)) = lower(v_name)
      and lower(btrim(coalesce(s.class_name, ''))) = lower(v_class)
    limit 1;
  end if;

  if v_row.id is null then
    insert into public.students (school_id, full_name, class_name)
    values (
      coalesce(v_school, 'TMP-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8))),
      v_name,
      v_class
    )
    returning * into v_row;
  end if;

  return query
    select v_row.id, v_row.full_name::text, v_row.school_id::text, v_row.class_name::text, 0::numeric;
end;
$$;

revoke all on function public.search_volunteer_students(text) from public;
revoke all on function public.volunteer_student_hours(uuid) from public;
revoke all on function public.add_volunteer_student(text, text, text) from public;

grant execute on function public.search_volunteer_students(text) to anon, authenticated;
grant execute on function public.volunteer_student_hours(uuid) to anon, authenticated;
grant execute on function public.add_volunteer_student(text, text, text) to anon, authenticated;
