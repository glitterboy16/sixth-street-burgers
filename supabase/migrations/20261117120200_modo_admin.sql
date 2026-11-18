-- Funciones que usa el modo admin de la web.

-- ¿Puede editar el usuario con sesión? (la web lo pregunta tras iniciar sesión y /api/revalidar/ antes de refrescar)
create or replace function public.soy_admin()
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select private.es_admin();
$$;
revoke execute on function public.soy_admin() from public, anon;
grant execute on function public.soy_admin() to authenticated;

-- Sustituye el horario entero de una vez: o se guarda todo o nada (las políticas RLS exigen admin).
-- tramos: [{ "dias": [1,2,3,4], "abre": "13:00", "cierra": "23:30" }, …]
create or replace function public.guardar_horario(tramos jsonb)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if not private.es_admin() then
    raise exception 'sin permiso' using errcode = '42501';
  end if;
  delete from public.horarios where id is not null;
  insert into public.horarios (dias, abre, cierra, orden)
  select t.dias, t.abre, t.cierra, (t.n - 1)::smallint
  from rows from (jsonb_to_recordset(tramos) as (dias smallint[], abre time, cierra time))
    with ordinality as t(dias, abre, cierra, n);
end;
$$;
revoke execute on function public.guardar_horario(jsonb) from public, anon;
grant execute on function public.guardar_horario(jsonb) to authenticated;
