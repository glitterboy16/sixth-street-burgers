-- Contenido editable de la web de Sixth Street Burgers: datos del local, horario y carta.
-- Lectura pública (la web usa la clave publicable). Escritura solo para usuarios dados de alta en public.admins.
-- Los textos visibles son jsonb { "es": "...", "en": "...", "de": "...", "fr": "...", "it": "..." }:
-- "es" es obligatorio y, si falta otro idioma, la web muestra el español.

create schema if not exists private;
grant usage on schema private to authenticated;

-- ── Admins ────────────────────────────────────────────────────────────────────────────────────────────
create table public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  creado timestamptz not null default now()
);
comment on table public.admins is 'Usuarios que pueden editar la web. Altas y bajas desde el panel de Supabase.';

create or replace function private.es_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.admins a where a.user_id = (select auth.uid()));
$$;
revoke execute on function private.es_admin() from public, anon;
grant execute on function private.es_admin() to authenticated;

create or replace function private.tocar()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.actualizado := now();
  return new;
end;
$$;

-- texto multiidioma válido: objeto con "es" en texto (los demás idiomas, opcionales)
create or replace function private.texto_ok(t jsonb)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select jsonb_typeof(t) = 'object' and jsonb_typeof(t -> 'es') = 'string' and length(trim(t ->> 'es')) > 0;
$$;
grant execute on function private.texto_ok(jsonb) to anon, authenticated;

-- ── Datos del local (una sola fila) ───────────────────────────────────────────────────────────────────
create table public.ajustes (
  id boolean primary key default true check (id),
  nombre text not null,
  direccion text not null,
  localidad text not null,
  isla text not null,
  codigo_postal text not null default '',
  telefono text not null default '',
  instagram_usuario text not null default '',
  instagram_url text not null default '',
  maps_url text not null default '',
  latitud double precision not null check (latitud between -90 and 90),
  longitud double precision not null check (longitud between -180 and 180),
  actualizado timestamptz not null default now()
);
comment on table public.ajustes is 'Datos básicos del local (dirección, teléfono, Instagram, ubicación del mapa). Una sola fila.';

-- ── Horario ───────────────────────────────────────────────────────────────────────────────────────────
create table public.horarios (
  id bigint generated always as identity primary key,
  dias smallint[] not null check (cardinality(dias) between 1 and 7 and dias <@ '{0,1,2,3,4,5,6}'::smallint[]),
  abre time not null,
  cierra time not null,
  orden smallint not null default 0,
  actualizado timestamptz not null default now()
);
comment on table public.horarios is 'Tramos de horario. Un día que no aparece en ningún tramo sale como cerrado.';
comment on column public.horarios.dias is '0 = domingo, 1 = lunes … 6 = sábado. Ej.: {1,2,3,4} = lunes a jueves.';
comment on column public.horarios.cierra is 'Puede ser menor que abre si cierra pasada la medianoche (00:30).';

-- ── Carta ─────────────────────────────────────────────────────────────────────────────────────────────
create table public.categorias (
  id text primary key check (id ~ '^[a-z0-9-]+$'),
  titulo jsonb not null check (private.texto_ok(titulo)),
  nota jsonb check (nota is null or private.texto_ok(nota)),
  tono text not null default 'plain' check (tono in ('cheese', 'plain', 'teal', 'red')),
  compacta boolean not null default false,
  orden smallint not null default 0,
  visible boolean not null default true,
  actualizado timestamptz not null default now()
);
comment on table public.categorias is 'Apartados de la carta (Hamburguesas, Entrantes, Bebidas…). id = ancla en la web (#hamburguesas).';
comment on column public.categorias.tono is 'Color del panel: cheese (amarillo), plain, teal o red.';
comment on column public.categorias.compacta is 'Lista apretada en columnas (bebidas).';

create table public.grupos (
  id bigint generated always as identity primary key,
  categoria_id text not null references public.categorias (id) on update cascade on delete cascade,
  titulo jsonb check (titulo is null or private.texto_ok(titulo)),
  orden smallint not null default 0,
  actualizado timestamptz not null default now()
);
create index grupos_categoria_idx on public.grupos (categoria_id);
comment on table public.grupos is 'Subgrupos dentro de un apartado (Refrescos, Cervezas…). Sin título si el apartado no se divide.';

create table public.platos (
  id bigint generated always as identity primary key,
  grupo_id bigint not null references public.grupos (id) on delete cascade,
  slug text unique check (slug ~ '^[a-z0-9-]+$'),
  nombre jsonb not null check (private.texto_ok(nombre)),
  descripcion jsonb check (descripcion is null or private.texto_ok(descripcion)),
  precio numeric(6, 2) not null check (precio >= 0),
  orden smallint not null default 0,
  visible boolean not null default true,
  actualizado timestamptz not null default now()
);
create index platos_grupo_idx on public.platos (grupo_id);
comment on table public.platos is 'Platos y bebidas con su precio en euros. visible = false lo oculta sin borrarlo.';
comment on column public.platos.slug is 'Solo para las hamburguesas de la portada (smash-burger, classic…): su precio sale de aquí.';

-- ── updated_at ────────────────────────────────────────────────────────────────────────────────────────
create trigger tocar before update on public.ajustes for each row execute function private.tocar();
create trigger tocar before update on public.horarios for each row execute function private.tocar();
create trigger tocar before update on public.categorias for each row execute function private.tocar();
create trigger tocar before update on public.grupos for each row execute function private.tocar();
create trigger tocar before update on public.platos for each row execute function private.tocar();

-- ── RLS ───────────────────────────────────────────────────────────────────────────────────────────────
alter table public.admins enable row level security;
alter table public.ajustes enable row level security;
alter table public.horarios enable row level security;
alter table public.categorias enable row level security;
alter table public.grupos enable row level security;
alter table public.platos enable row level security;

revoke all on public.admins, public.ajustes, public.horarios, public.categorias, public.grupos, public.platos from anon;
revoke truncate, references, trigger on public.admins, public.ajustes, public.horarios, public.categorias, public.grupos, public.platos from authenticated;
grant select on public.ajustes, public.horarios, public.categorias, public.grupos, public.platos to anon;
revoke insert, update, delete on public.admins from authenticated;

create policy "admins: se ven entre ellos" on public.admins
  for select to authenticated using ((select private.es_admin()));

-- lectura pública
create policy "ajustes: lectura" on public.ajustes for select to anon, authenticated using (true);
create policy "horarios: lectura" on public.horarios for select to anon, authenticated using (true);
create policy "grupos: lectura" on public.grupos for select to anon, authenticated using (true);
create policy "categorias: lectura publica" on public.categorias for select to anon using (visible);
create policy "categorias: lectura" on public.categorias for select to authenticated
  using (visible or (select private.es_admin()));
create policy "platos: lectura publica" on public.platos for select to anon using (visible);
create policy "platos: lectura" on public.platos for select to authenticated
  using (visible or (select private.es_admin()));

-- escritura: solo admins
create policy "ajustes: editar" on public.ajustes for update to authenticated
  using ((select private.es_admin())) with check ((select private.es_admin()));

create policy "horarios: crear" on public.horarios for insert to authenticated with check ((select private.es_admin()));
create policy "horarios: editar" on public.horarios for update to authenticated
  using ((select private.es_admin())) with check ((select private.es_admin()));
create policy "horarios: borrar" on public.horarios for delete to authenticated using ((select private.es_admin()));

create policy "categorias: crear" on public.categorias for insert to authenticated with check ((select private.es_admin()));
create policy "categorias: editar" on public.categorias for update to authenticated
  using ((select private.es_admin())) with check ((select private.es_admin()));
create policy "categorias: borrar" on public.categorias for delete to authenticated using ((select private.es_admin()));

create policy "grupos: crear" on public.grupos for insert to authenticated with check ((select private.es_admin()));
create policy "grupos: editar" on public.grupos for update to authenticated
  using ((select private.es_admin())) with check ((select private.es_admin()));
create policy "grupos: borrar" on public.grupos for delete to authenticated using ((select private.es_admin()));

create policy "platos: crear" on public.platos for insert to authenticated with check ((select private.es_admin()));
create policy "platos: editar" on public.platos for update to authenticated
  using ((select private.es_admin())) with check ((select private.es_admin()));
create policy "platos: borrar" on public.platos for delete to authenticated using ((select private.es_admin()));

-- ── Lectura de la web en una sola llamada ─────────────────────────────────────────────────────────────
-- Devuelve { ajustes, horarios, carta } con la forma de src/data/carta.ts. Solo lo visible; los apartados y
-- grupos que se quedan sin platos visibles los descarta la web.
create or replace function public.datos_web()
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select jsonb_build_object(
    'ajustes', (select to_jsonb(a) - 'id' - 'actualizado' from public.ajustes a limit 1),
    'horarios', coalesce((
      select jsonb_agg(
        jsonb_build_object('dias', h.dias, 'abre', to_char(h.abre, 'HH24:MI'), 'cierra', to_char(h.cierra, 'HH24:MI'))
        order by h.orden, h.id)
      from public.horarios h
    ), '[]'::jsonb),
    'carta', coalesce((
      select jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
        'id', c.id,
        'titulo', c.titulo,
        'nota', c.nota,
        'tone', c.tono,
        'compacta', c.compacta,
        'grupos', coalesce((
          select jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
            'titulo', g.titulo,
            'platos', coalesce((
              select jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
                'slug', p.slug, 'nombre', p.nombre, 'desc', p.descripcion, 'precio', p.precio))
                order by p.orden, p.id)
              from public.platos p
              where p.grupo_id = g.id and p.visible
            ), '[]'::jsonb)))
            order by g.orden, g.id)
          from public.grupos g
          where g.categoria_id = c.id
        ), '[]'::jsonb)))
        order by c.orden, c.id)
      from public.categorias c
      where c.visible
    ), '[]'::jsonb)
  );
$$;
revoke execute on function public.datos_web() from public;
grant execute on function public.datos_web() to anon, authenticated;
