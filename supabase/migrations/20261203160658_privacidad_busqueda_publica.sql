-- 1. El público ya no lee la tabla difuntos directamente: solo a través de funciones
revoke select on public.difuntos from anon;
drop policy if exists dif_read_pub on public.difuntos;
-- usuarios autenticados que no son admin tampoco ven nada (cualquiera podría registrarse)
drop policy if exists dif_read_auth on public.difuntos;
create policy dif_read_admin on public.difuntos for select to authenticated using (privado.es_admin());

-- 2. Consentimiento de la familia
alter table public.difuntos add column if not exists consentimiento_fecha date;
update public.difuntos set consentimiento_fecha = created_at::date where publico and consentimiento_fecha is null;

-- 3. Ayudante para la política de condolencias (anon ya no puede leer difuntos)
create or replace function privado.difunto_publico(p_id text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from difuntos where id = p_id and publico);
$$;
grant execute on function privado.difunto_publico(text) to anon, authenticated;
drop policy if exists con_insert on public.condolencias;
create policy con_insert on public.condolencias for insert to anon, authenticated
  with check (aprobada = false and privado.difunto_publico(difunto_id));

-- 4. Búsqueda pública: mínimo 3 letras, máximo 20 resultados, solo años
create or replace function public.buscar_difuntos(p_q text, p_bloque text default null, p_anio int default null)
returns table (id text, nombres text, apellidos text, anio_nac int, anio_fal int, espacio_id text)
language plpgsql stable security definer set search_path = public as $$
declare
  palabras text[];
  w text;
begin
  if p_q is null or char_length(regexp_replace(p_q, '\s', '', 'g')) < 3 then
    return;
  end if;
  palabras := regexp_split_to_array(lower(trim(p_q)), '\s+');
  return query
    select d.id, d.nombres, d.apellidos,
           extract(year from d.nacimiento)::int, extract(year from d.fallecimiento)::int, d.espacio_id
    from difuntos d
    where d.publico
      and (p_bloque is null or p_bloque = '' or d.espacio_id like p_bloque || '-%')
      and (p_anio is null or extract(year from d.fallecimiento) = p_anio)
      and not exists (
        select 1 from unnest(palabras) w2
        where char_length(w2) > 0
          and translate(lower(d.nombres || ' ' || d.apellidos), 'áéíóúüñ', 'aeiouun')
              not like '%' || translate(w2, 'áéíóúüñ', 'aeiouun') || '%')
    order by d.apellidos, d.nombres
    limit 20;
end $$;

create or replace function public.memorial(p_id text)
returns table (id text, nombres text, apellidos text, anio_nac int, anio_fal int, espacio_id text, mensaje text)
language sql stable security definer set search_path = public as $$
  select d.id, d.nombres, d.apellidos, extract(year from d.nacimiento)::int, extract(year from d.fallecimiento)::int, d.espacio_id, d.mensaje
  from difuntos d where d.id = upper(trim(p_id)) and d.publico;
$$;

create or replace function public.recientes()
returns table (id text, nombres text, apellidos text, anio_nac int, anio_fal int, espacio_id text)
language sql stable security definer set search_path = public as $$
  select d.id, d.nombres, d.apellidos, extract(year from d.nacimiento)::int, extract(year from d.fallecimiento)::int, d.espacio_id
  from difuntos d where d.publico order by d.fallecimiento desc limit 4;
$$;

grant execute on function public.buscar_difuntos(text,text,int), public.memorial(text), public.recientes() to anon, authenticated;
