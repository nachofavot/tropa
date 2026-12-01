-- Tropa · núcleo: tablas, índices, seguridad por filas (RLS) y auditoría.
-- Correr una sola vez en el SQL Editor de Supabase (o con la CLI).

create extension if not exists pgcrypto;

-- ───────────── funciones comunes ─────────────
create or replace function tocar_actualizado() returns trigger language plpgsql as $$
begin new.actualizado_en := now(); return new; end $$;

-- ───────────── establecimientos y miembros ─────────────
create table establecimientos (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  renspa text, cuig text, localidad text,
  moneda text not null default 'ARS',
  creado_por uuid default auth.uid(), creado_en timestamptz not null default now(),
  actualizado_en timestamptz, borrado_en timestamptz
);

create table miembros (
  id uuid primary key default gen_random_uuid(),
  establecimiento_id uuid not null references establecimientos(id),
  usuario_id uuid not null references auth.users(id),
  rol text not null check (rol in ('admin','empleado')),
  nombre text, email text,
  creado_por uuid default auth.uid(), creado_en timestamptz not null default now(),
  actualizado_en timestamptz, borrado_en timestamptz,
  unique (establecimiento_id, usuario_id)
);

create or replace function es_miembro(est uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from miembros m where m.establecimiento_id = est and m.usuario_id = auth.uid() and m.borrado_en is null)
$$;

create or replace function es_admin(est uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from miembros m where m.establecimiento_id = est and m.usuario_id = auth.uid() and m.rol = 'admin' and m.borrado_en is null)
$$;

-- ───────────── potreros y animales ─────────────
create table potreros (
  id uuid primary key default gen_random_uuid(),
  establecimiento_id uuid not null references establecimientos(id),
  nombre text not null, uso text not null default 'Cría', recurso text,
  hectareas numeric(10,2) not null default 0 check (hectareas >= 0),
  orden int not null default 0,
  creado_por uuid default auth.uid(), creado_en timestamptz not null default now(),
  actualizado_en timestamptz, borrado_en timestamptz
);

create table animales (
  id uuid primary key default gen_random_uuid(),
  establecimiento_id uuid not null references establecimientos(id),
  caravana text,
  caravana_senasa text,
  provisoria boolean not null default false,
  apodo text,
  sexo text not null check (sexo in ('H','M')),
  raza text,
  nacimiento date not null,
  nacimiento_aprox boolean not null default false,
  madre_id uuid references animales(id),
  padre_id uuid references animales(id),
  padre_texto text,                       -- toro de afuera o sin registrar
  peso_nacer numeric(6,1),
  es_toro boolean not null default false,
  origen text not null default 'nacido' check (origen in ('nacido','comprado','importado')),
  potrero_id uuid references potreros(id),
  estado text not null default 'activo' check (estado in ('activo','vendido','baja')),
  reposicion boolean not null default false,
  foto_path text,
  clave_externa text,
  creado_por uuid default auth.uid(), creado_en timestamptz not null default now(),
  actualizado_en timestamptz, borrado_en timestamptz
);
create unique index animales_caravana_activa on animales(establecimiento_id, caravana)
  where estado = 'activo' and borrado_en is null and caravana is not null;
create unique index animales_clave_externa on animales(establecimiento_id, clave_externa) where clave_externa is not null;
create index animales_madre on animales(madre_id);
create index animales_padre on animales(padre_id);

create table caravanas_historial (
  id uuid primary key default gen_random_uuid(),
  establecimiento_id uuid not null references establecimientos(id),
  animal_id uuid not null references animales(id),
  caravana text not null, desde date not null, hasta date,
  creado_por uuid default auth.uid(), creado_en timestamptz not null default now(),
  actualizado_en timestamptz, borrado_en timestamptz
);

-- ───────────── hacienda: operaciones y eventos ─────────────
create table operaciones_hacienda (
  id uuid primary key default gen_random_uuid(),
  establecimiento_id uuid not null references establecimientos(id),
  tipo text not null check (tipo in ('compra','venta')),
  fecha date not null, contraparte text, dte text,
  comision_pct numeric(5,2) not null default 0,
  kg_total numeric(10,1), precio_kg numeric(12,2),
  creado_por uuid default auth.uid(), creado_en timestamptz not null default now(),
  actualizado_en timestamptz, borrado_en timestamptz
);

create table operacion_items (
  id uuid primary key default gen_random_uuid(),
  establecimiento_id uuid not null references establecimientos(id),
  operacion_id uuid not null references operaciones_hacienda(id),
  animal_id uuid not null references animales(id),
  kg numeric(8,1) not null, precio_kg numeric(12,2) not null,
  creado_por uuid default auth.uid(), creado_en timestamptz not null default now(),
  actualizado_en timestamptz, borrado_en timestamptz
);

create table eventos (
  id uuid primary key default gen_random_uuid(),
  establecimiento_id uuid not null references establecimientos(id),
  animal_id uuid not null references animales(id),
  tipo text not null check (tipo in ('nacimiento','parto','pesada','vacuna','tratamiento','antiparasitario','tacto','servicio','destete','cambio_potrero','compra','venta','baja','observacion','senalada','caravana')),
  fecha date not null,
  datos jsonb not null default '{}'::jsonb,
  foto_path text,
  operacion_id uuid references operaciones_hacienda(id),
  clave_externa text,
  creado_por uuid default auth.uid(), creado_en timestamptz not null default now(),
  actualizado_en timestamptz, borrado_en timestamptz
);
create index eventos_animal on eventos(animal_id, fecha desc);
create index eventos_tipo on eventos(establecimiento_id, tipo, fecha);
create unique index eventos_clave_externa on eventos(establecimiento_id, clave_externa) where clave_externa is not null;

-- ───────────── plata ─────────────
create table categorias_fin (
  id uuid primary key default gen_random_uuid(),
  establecimiento_id uuid not null references establecimientos(id),
  nombre text not null, tipo text not null check (tipo in ('in','out')),
  creado_por uuid default auth.uid(), creado_en timestamptz not null default now(),
  actualizado_en timestamptz, borrado_en timestamptz,
  unique (establecimiento_id, nombre)
);

create table movimientos_financieros (
  id uuid primary key default gen_random_uuid(),
  establecimiento_id uuid not null references establecimientos(id),
  fecha date not null,
  tipo text not null check (tipo in ('in','out')),
  categoria_id uuid not null references categorias_fin(id),
  concepto text not null,
  monto numeric(14,2) not null check (monto >= 0),
  origen text not null default 'manual' check (origen in ('manual','gastosbot','planilla')),
  operacion_id uuid references operaciones_hacienda(id),
  clave_externa text,
  creado_por uuid default auth.uid(), creado_en timestamptz not null default now(),
  actualizado_en timestamptz, borrado_en timestamptz
);
create index movimientos_fecha on movimientos_financieros(establecimiento_id, fecha desc);
create unique index movimientos_clave_externa on movimientos_financieros(establecimiento_id, clave_externa) where clave_externa is not null;

-- ───────────── auditoría ─────────────
create table auditoria (
  id bigint generated always as identity primary key,
  establecimiento_id uuid not null,
  tabla text not null, fila_id uuid, accion text not null,
  antes jsonb, despues jsonb,
  usuario_id uuid default auth.uid(),
  en timestamptz not null default now()
);
create index auditoria_est on auditoria(establecimiento_id, en desc);

create or replace function auditar() returns trigger
language plpgsql security definer set search_path = public as $$
declare fila jsonb; est uuid;
begin
  fila := to_jsonb(coalesce(new, old));
  est := coalesce((fila->>'establecimiento_id')::uuid, case when tg_table_name = 'establecimientos' then (fila->>'id')::uuid end);
  insert into auditoria(establecimiento_id, tabla, fila_id, accion, antes, despues)
  values (est, tg_table_name, (fila->>'id')::uuid, tg_op,
          case when tg_op <> 'INSERT' then to_jsonb(old) end,
          case when tg_op <> 'DELETE' then to_jsonb(new) end);
  return coalesce(new, old);
end $$;

do $$
declare t text;
begin
  foreach t in array array['establecimientos','miembros','potreros','animales','caravanas_historial','operaciones_hacienda','operacion_items','eventos','categorias_fin','movimientos_financieros']
  loop
    execute format('create trigger %I_auditar after insert or update or delete on %I for each row execute function auditar()', t, t);
    execute format('create trigger %I_actualizado before update on %I for each row execute function tocar_actualizado()', t, t);
    execute format('alter table %I enable row level security', t);
  end loop;
end $$;
alter table auditoria enable row level security;

-- ───────────── categorías por defecto al crear un campo ─────────────
create or replace function categorias_iniciales() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into categorias_fin(establecimiento_id, nombre, tipo)
  select new.id, n, 'out' from unnest(array['Alimento','Sanidad','Personal','Combustible','Mantenimiento','Impuestos y servicios','Comisiones y guías','Compra de hacienda','Otros']) n;
  insert into categorias_fin(establecimiento_id, nombre, tipo) values (new.id,'Venta de hacienda','in'), (new.id,'Otros ingresos','in');
  return new;
end $$;
create trigger establecimientos_categorias after insert on establecimientos for each row execute function categorias_iniciales();

-- Crea un campo y deja al usuario actual como administrador.
create or replace function crear_establecimiento(p_nombre text, p_renspa text, p_cuig text, p_localidad text) returns uuid
language plpgsql security definer set search_path = public as $$
declare nuevo uuid;
begin
  if auth.uid() is null then raise exception 'Hay que iniciar sesión'; end if;
  insert into establecimientos(nombre, renspa, cuig, localidad, creado_por) values (p_nombre, p_renspa, p_cuig, p_localidad, auth.uid()) returning id into nuevo;
  insert into miembros(establecimiento_id, usuario_id, rol, creado_por) values (nuevo, auth.uid(), 'admin', auth.uid());
  return nuevo;
end $$;

-- ───────────── políticas ─────────────
-- Rodeo: cualquier miembro lee y carga.
do $$
declare t text;
begin
  foreach t in array array['animales','caravanas_historial','eventos']
  loop
    execute format('create policy %I_leer on %I for select to authenticated using (es_miembro(establecimiento_id))', t, t);
    execute format('create policy %I_crear on %I for insert to authenticated with check (es_miembro(establecimiento_id))', t, t);
    execute format('create policy %I_editar on %I for update to authenticated using (es_miembro(establecimiento_id)) with check (es_miembro(establecimiento_id))', t, t);
  end loop;
  -- Plata y configuración: solo administradores (lectura incluida para la plata).
  foreach t in array array['operaciones_hacienda','operacion_items','categorias_fin','movimientos_financieros']
  loop
    execute format('create policy %I_admin on %I for all to authenticated using (es_admin(establecimiento_id)) with check (es_admin(establecimiento_id))', t, t);
  end loop;
end $$;

create policy potreros_leer on potreros for select to authenticated using (es_miembro(establecimiento_id));
create policy potreros_admin on potreros for all to authenticated using (es_admin(establecimiento_id)) with check (es_admin(establecimiento_id));

create policy establecimientos_leer on establecimientos for select to authenticated using (es_miembro(id));
create policy establecimientos_editar on establecimientos for update to authenticated using (es_admin(id)) with check (es_admin(id));

create policy miembros_leer on miembros for select to authenticated using (es_miembro(establecimiento_id));
create policy miembros_admin on miembros for all to authenticated using (es_admin(establecimiento_id)) with check (es_admin(establecimiento_id));

create policy auditoria_leer on auditoria for select to authenticated using (es_admin(establecimiento_id));

grant select, insert, update on all tables in schema public to authenticated;
grant usage on all sequences in schema public to authenticated;
grant execute on function crear_establecimiento(text,text,text,text) to authenticated;
grant execute on function es_miembro(uuid), es_admin(uuid) to authenticated;
