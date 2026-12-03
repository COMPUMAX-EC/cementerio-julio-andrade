alter table public.solicitudes add column if not exists respuestas jsonb;
alter table public.solicitudes add column if not exists contacto_preferido text;

drop function if exists public.crear_solicitud(text,text,text,text,text,text);
create or replace function public.crear_solicitud(
  p_tipo text, p_nombre text, p_cedula text, p_telefono text, p_correo text, p_detalle text,
  p_respuestas jsonb default null, p_contacto text default null)
returns text language plpgsql security definer set search_path = public as $$
declare v_id text;
begin
  if p_respuestas is not null and (jsonb_typeof(p_respuestas) <> 'object' or length(p_respuestas::text) > 4000) then
    raise exception 'respuestas no válidas';
  end if;
  insert into solicitudes(tipo, nombre, cedula, telefono, correo, detalle, respuestas, contacto_preferido)
  values (left(p_tipo,80), left(p_nombre,120), p_cedula, left(p_telefono,30), nullif(left(p_correo,120),''),
          left(p_detalle,2000), p_respuestas, left(p_contacto,20))
  returning id into v_id;
  return v_id;
end $$;
grant execute on function public.crear_solicitud(text,text,text,text,text,text,jsonb,text) to anon, authenticated;
