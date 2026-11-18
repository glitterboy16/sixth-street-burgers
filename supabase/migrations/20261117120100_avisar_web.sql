-- Cada cambio en el contenido avisa a la web (POST a /api/revalidar/) para que lo muestre al momento.
-- La URL y el secreto viven en Vault (no en el código):
--   select vault.create_secret('https://<dominio>/api/revalidar/', 'web_revalidar_url');
--   select vault.create_secret('<mismo valor que REVALIDAR_SECRET en Vercel>', 'web_revalidar_secreto');
-- Sin esos secretos no se avisa y la web se refresca sola cada hora.

create extension if not exists pg_net with schema extensions;

create or replace function private.avisar_web()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  destino text;
  secreto text;
begin
  select decrypted_secret into destino from vault.decrypted_secrets where name = 'web_revalidar_url';
  select decrypted_secret into secreto from vault.decrypted_secrets where name = 'web_revalidar_secreto';
  if destino is not null and secreto is not null then
    perform net.http_post(
      url := destino,
      body := jsonb_build_object('tabla', tg_table_name),
      headers := jsonb_build_object('Content-Type', 'application/json', 'x-revalidar', secreto)
    );
  end if;
  return null;
end;
$$;
revoke execute on function private.avisar_web() from public, anon, authenticated;

create trigger avisar_web after insert or update or delete on public.ajustes
  for each statement execute function private.avisar_web();
create trigger avisar_web after insert or update or delete on public.horarios
  for each statement execute function private.avisar_web();
create trigger avisar_web after insert or update or delete on public.categorias
  for each statement execute function private.avisar_web();
create trigger avisar_web after insert or update or delete on public.grupos
  for each statement execute function private.avisar_web();
create trigger avisar_web after insert or update or delete on public.platos
  for each statement execute function private.avisar_web();
