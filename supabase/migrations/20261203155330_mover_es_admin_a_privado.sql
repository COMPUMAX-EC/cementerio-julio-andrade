create schema if not exists privado;
grant usage on schema privado to anon, authenticated;
alter function public.es_admin() set schema privado;
grant execute on function privado.es_admin() to anon, authenticated;
