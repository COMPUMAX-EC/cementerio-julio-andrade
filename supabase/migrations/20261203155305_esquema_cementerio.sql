create table public.administradores (
  email text primary key,
  nombre text,
  rol text not null default 'administrador' check (rol in ('administrador','secretaria','recaudacion'))
);

create or replace function public.es_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from administradores where lower(email) = lower(auth.jwt() ->> 'email'));
$$;

create table public.espacios (
  id text primary key,
  bloque text not null,
  fila int not null,
  numero int not null,
  tipo text not null default 'nicho' check (tipo in ('nicho','boveda','mausoleo','terreno')),
  estado text not null default 'disponible' check (estado in ('disponible','reservado','mantenimiento')),
  unique (bloque, fila, numero)
);

create sequence public.difuntos_seq;
create table public.difuntos (
  id text primary key default 'JA-' || lpad(nextval('public.difuntos_seq')::text, 4, '0'),
  nombres text not null,
  apellidos text not null,
  nacimiento date,
  fallecimiento date not null,
  espacio_id text unique references public.espacios(id),
  mensaje text,
  vence date,
  publico boolean not null default true,
  responsable_nombre text,
  responsable_telefono text,
  created_at timestamptz not null default now()
);

create table public.condolencias (
  id bigint generated always as identity primary key,
  difunto_id text not null references public.difuntos(id) on delete cascade,
  autor text not null check (char_length(autor) between 2 and 60),
  mensaje text not null check (char_length(mensaje) between 2 and 400),
  aprobada boolean not null default false,
  created_at timestamptz not null default now()
);

create sequence public.solicitudes_seq start 1;
create table public.solicitudes (
  id text primary key default 'T-' || to_char(now(),'YYYY') || '-' || lpad(nextval('public.solicitudes_seq')::text, 4, '0'),
  tipo text not null,
  nombre text not null,
  cedula text not null check (cedula ~ '^[0-9]{10}$'),
  telefono text not null,
  correo text,
  detalle text,
  estado text not null default 'pendiente' check (estado in ('pendiente','aprobada','rechazada')),
  created_at timestamptz not null default now()
);

alter table public.administradores enable row level security;
alter table public.espacios enable row level security;
alter table public.difuntos enable row level security;
alter table public.condolencias enable row level security;
alter table public.solicitudes enable row level security;

-- administradores: solo admins
create policy adm_all on public.administradores for all to authenticated using (es_admin()) with check (es_admin());

-- espacios: lectura pública, edición admin
create policy esp_read on public.espacios for select to anon, authenticated using (true);
create policy esp_admin on public.espacios for all to authenticated using (es_admin()) with check (es_admin());

-- difuntos: público solo autorizados y sin datos del responsable (permiso por columnas)
revoke select on public.difuntos from anon;
grant select (id, nombres, apellidos, nacimiento, fallecimiento, espacio_id, mensaje, publico) on public.difuntos to anon;
create policy dif_read_pub on public.difuntos for select to anon using (publico);
create policy dif_read_auth on public.difuntos for select to authenticated using (publico or es_admin());
create policy dif_admin on public.difuntos for all to authenticated using (es_admin()) with check (es_admin());

-- condolencias: cualquiera escribe (queda por aprobar), se publican solo aprobadas
create policy con_read on public.condolencias for select to anon, authenticated using (aprobada or es_admin());
create policy con_insert on public.condolencias for insert to anon, authenticated
  with check (aprobada = false and exists (select 1 from difuntos d where d.id = difunto_id and d.publico));
create policy con_admin on public.condolencias for all to authenticated using (es_admin()) with check (es_admin());

-- solicitudes: solo admin; el público usa funciones
create policy sol_admin on public.solicitudes for all to authenticated using (es_admin()) with check (es_admin());

create or replace function public.crear_solicitud(p_tipo text, p_nombre text, p_cedula text, p_telefono text, p_correo text, p_detalle text)
returns text language plpgsql security definer set search_path = public as $$
declare v_id text;
begin
  insert into solicitudes(tipo, nombre, cedula, telefono, correo, detalle)
  values (left(p_tipo,80), left(p_nombre,120), p_cedula, left(p_telefono,30), nullif(left(p_correo,120),''), left(p_detalle,1000))
  returning id into v_id;
  return v_id;
end $$;

create or replace function public.estado_solicitud(p_id text, p_cedula text)
returns table (id text, tipo text, estado text, created_at timestamptz)
language sql stable security definer set search_path = public as $$
  select s.id, s.tipo, s.estado, s.created_at from solicitudes s where s.id = upper(trim(p_id)) and s.cedula = trim(p_cedula);
$$;

-- mapa: estado de cada espacio, sin revelar quién ocupa los registros privados
create or replace function public.mapa(p_bloque text)
returns table (id text, fila int, numero int, tipo text, estado text, difunto_id text, nombre text)
language sql stable security definer set search_path = public as $$
  select e.id, e.fila, e.numero, e.tipo,
         case when d.id is not null then 'ocupado' else e.estado end,
         case when d.publico then d.id end,
         case when d.publico then d.nombres || ' ' || d.apellidos end
  from espacios e left join difuntos d on d.espacio_id = e.id
  where e.bloque = p_bloque order by e.fila, e.numero;
$$;

create or replace function public.resumen()
returns table (difuntos bigint, total bigint, ocupados bigint, disponibles bigint)
language sql stable security definer set search_path = public as $$
  select (select count(*) from difuntos),
         (select count(*) from espacios),
         (select count(*) from difuntos where espacio_id is not null),
         (select count(*) from espacios e where e.estado = 'disponible' and not exists (select 1 from difuntos d where d.espacio_id = e.id));
$$;

revoke execute on function public.es_admin() from anon;
grant execute on function public.crear_solicitud(text,text,text,text,text,text), public.estado_solicitud(text,text), public.mapa(text), public.resumen() to anon, authenticated;
