-- Tropa · parte 2: reproducción, engorde, sanidad, finanzas avanzadas, maquinaria,
-- potreros (lluvias y recuentos), calendario, catálogos y precios de referencia.
-- Se corre una sola vez en el SQL Editor de Supabase, después de 0001_nucleo.sql.

-- Configuración del campo (objetivos, precios propios, avisos): un json para no sumar columnas por cada ajuste.
alter table establecimientos add column if not exists config jsonb not null default '{}'::jsonb;

-- ───────────── reproducción ─────────────
create table temporadas_servicio (
  id uuid primary key default gen_random_uuid(),
  establecimiento_id uuid not null references establecimientos(id),
  anio int not null, inicio date not null, fin date not null check (fin >= inicio),
  notas text,
  creado_por uuid default auth.uid(), creado_en timestamptz not null default now(),
  actualizado_en timestamptz, borrado_en timestamptz
);
create unique index temporadas_anio on temporadas_servicio(establecimiento_id, anio) where borrado_en is null;

create table servicio_asignaciones (
  id uuid primary key default gen_random_uuid(),
  establecimiento_id uuid not null references establecimientos(id),
  temporada_id uuid not null references temporadas_servicio(id),
  hembra_id uuid not null references animales(id),
  toro_id uuid references animales(id),
  creado_por uuid default auth.uid(), creado_en timestamptz not null default now(),
  actualizado_en timestamptz, borrado_en timestamptz
);
create unique index servicio_hembra on servicio_asignaciones(temporada_id, hembra_id) where borrado_en is null;

-- ───────────── engorde a corral ─────────────
create table tandas_encierre (
  id uuid primary key default gen_random_uuid(),
  establecimiento_id uuid not null references establecimientos(id),
  nombre text not null, inicio date not null, fin date,
  peso_objetivo numeric(8,2) not null default 380 check (peso_objetivo > 0),
  precio_balanceado numeric(12,2) not null default 0 check (precio_balanceado >= 0), -- por kg
  potrero_id uuid references potreros(id),
  notas text,
  creado_por uuid default auth.uid(), creado_en timestamptz not null default now(),
  actualizado_en timestamptz, borrado_en timestamptz
);

create table tanda_animales (
  id uuid primary key default gen_random_uuid(),
  establecimiento_id uuid not null references establecimientos(id),
  tanda_id uuid not null references tandas_encierre(id),
  animal_id uuid not null references animales(id),
  entrada date not null, salida date,
  creado_por uuid default auth.uid(), creado_en timestamptz not null default now(),
  actualizado_en timestamptz, borrado_en timestamptz
);
create unique index tanda_animal on tanda_animales(tanda_id, animal_id) where borrado_en is null;

create table entregas_balanceado (
  id uuid primary key default gen_random_uuid(),
  establecimiento_id uuid not null references establecimientos(id),
  tanda_id uuid not null references tandas_encierre(id),
  fecha date not null, kg numeric(12,2) not null check (kg > 0),
  costo numeric(14,2), notas text,
  creado_por uuid default auth.uid(), creado_en timestamptz not null default now(),
  actualizado_en timestamptz, borrado_en timestamptz
);

-- ───────────── sanidad: insumos y stock ─────────────
create table insumos (
  id uuid primary key default gen_random_uuid(),
  establecimiento_id uuid not null references establecimientos(id),
  nombre text not null, unidad text not null default 'dosis',
  tipo text not null default 'sanitario' check (tipo in ('sanitario','alimento','otro')),
  stock_minimo numeric(12,2) not null default 0,
  creado_por uuid default auth.uid(), creado_en timestamptz not null default now(),
  actualizado_en timestamptz, borrado_en timestamptz
);

create table insumo_movimientos (
  id uuid primary key default gen_random_uuid(),
  establecimiento_id uuid not null references establecimientos(id),
  insumo_id uuid not null references insumos(id),
  fecha date not null, cantidad numeric(12,2) not null check (cantidad <> 0), -- + compra, − uso
  costo numeric(14,2), notas text,
  creado_por uuid default auth.uid(), creado_en timestamptz not null default now(),
  actualizado_en timestamptz, borrado_en timestamptz
);

-- ───────────── maquinaria ─────────────
create table maquinas (
  id uuid primary key default gen_random_uuid(),
  establecimiento_id uuid not null references establecimientos(id),
  nombre text not null, tipo text, marca text, modelo text, anio int,
  horas numeric(10,1), notas text,
  creado_por uuid default auth.uid(), creado_en timestamptz not null default now(),
  actualizado_en timestamptz, borrado_en timestamptz
);

create table mantenimientos (
  id uuid primary key default gen_random_uuid(),
  establecimiento_id uuid not null references establecimientos(id),
  maquina_id uuid not null references maquinas(id),
  fecha date not null, tipo text not null, horas numeric(10,1), costo numeric(14,2),
  proximo_fecha date, proximo_horas numeric(10,1), notas text,
  creado_por uuid default auth.uid(), creado_en timestamptz not null default now(),
  actualizado_en timestamptz, borrado_en timestamptz
);

-- ───────────── campo: lluvias y recuentos ─────────────
create table lluvias (
  id uuid primary key default gen_random_uuid(),
  establecimiento_id uuid not null references establecimientos(id),
  potrero_id uuid references potreros(id),
  fecha date not null, mm numeric(6,1) not null check (mm >= 0),
  creado_por uuid default auth.uid(), creado_en timestamptz not null default now(),
  actualizado_en timestamptz, borrado_en timestamptz
);

create table recuentos (
  id uuid primary key default gen_random_uuid(),
  establecimiento_id uuid not null references establecimientos(id),
  potrero_id uuid not null references potreros(id),
  fecha date not null, contados int not null check (contados >= 0), esperados int not null,
  notas text,
  creado_por uuid default auth.uid(), creado_en timestamptz not null default now(),
  actualizado_en timestamptz, borrado_en timestamptz
);

-- ───────────── calendario de trabajos ─────────────
create table trabajos (
  id uuid primary key default gen_random_uuid(),
  establecimiento_id uuid not null references establecimientos(id),
  fecha date not null, titulo text not null,
  tipo text not null default 'otro', -- vacuna, tacto, destete, servicio, pesada, otro
  seleccion jsonb not null default '{}'::jsonb, -- {categoria} | {potrero_id} | {ids: []}
  hecho boolean not null default false, notas text,
  creado_por uuid default auth.uid(), creado_en timestamptz not null default now(),
  actualizado_en timestamptz, borrado_en timestamptz
);

-- ───────────── plata: presupuesto, cheques y precios ─────────────
create table presupuestos (
  id uuid primary key default gen_random_uuid(),
  establecimiento_id uuid not null references establecimientos(id),
  campania int not null, -- año en que empieza la campaña (julio a junio)
  categoria_id uuid not null references categorias_fin(id),
  monto numeric(14,2) not null check (monto >= 0),
  creado_por uuid default auth.uid(), creado_en timestamptz not null default now(),
  actualizado_en timestamptz, borrado_en timestamptz
);
create unique index presupuesto_cat on presupuestos(establecimiento_id, campania, categoria_id) where borrado_en is null;

create table cheques (
  id uuid primary key default gen_random_uuid(),
  establecimiento_id uuid not null references establecimientos(id),
  tipo text not null check (tipo in ('recibido','emitido')),
  numero text, banco text, tercero text,
  monto numeric(14,2) not null check (monto > 0),
  emision date, vencimiento date not null,
  estado text not null default 'pendiente' check (estado in ('pendiente','depositado','cobrado','pagado','endosado','rechazado')),
  notas text,
  creado_por uuid default auth.uid(), creado_en timestamptz not null default now(),
  actualizado_en timestamptz, borrado_en timestamptz
);

create table precios_referencia (
  id uuid primary key default gen_random_uuid(),
  establecimiento_id uuid not null references establecimientos(id),
  fecha date not null,
  dolar numeric(12,2), ternero_kg numeric(12,2), vaca_kg numeric(12,2), novillo_kg numeric(12,2),
  fuente text,
  creado_por uuid default auth.uid(), creado_en timestamptz not null default now(),
  actualizado_en timestamptz, borrado_en timestamptz
);
create unique index precios_fecha on precios_referencia(establecimiento_id, fecha) where borrado_en is null;

-- ───────────── catálogo de venta con enlace público ─────────────
create table catalogos (
  id uuid primary key default gen_random_uuid(),
  establecimiento_id uuid not null references establecimientos(id),
  titulo text not null, token text not null unique default replace(gen_random_uuid()::text, '-', ''),
  animales uuid[] not null default '{}', precio_kg numeric(12,2), notas text,
  activo boolean not null default true,
  creado_por uuid default auth.uid(), creado_en timestamptz not null default now(),
  actualizado_en timestamptz, borrado_en timestamptz
);

-- ───────────── auditoría, fechas y RLS ─────────────
do $$
declare t text;
begin
  foreach t in array array['temporadas_servicio','servicio_asignaciones','tandas_encierre','tanda_animales','entregas_balanceado',
    'insumos','insumo_movimientos','maquinas','mantenimientos','lluvias','recuentos','trabajos','presupuestos','cheques',
    'precios_referencia','catalogos']
  loop
    execute format('create trigger %I_auditar after insert or update or delete on %I for each row execute function auditar()', t, t);
    execute format('create trigger %I_actualizado before update on %I for each row execute function tocar_actualizado()', t, t);
    execute format('alter table %I enable row level security', t);
  end loop;
  -- Trabajo de campo: cualquier miembro lee y carga.
  foreach t in array array['tanda_animales','entregas_balanceado','insumo_movimientos','mantenimientos','lluvias','recuentos','trabajos','servicio_asignaciones']
  loop
    execute format('create policy %I_leer on %I for select to authenticated using (es_miembro(establecimiento_id))', t, t);
    execute format('create policy %I_crear on %I for insert to authenticated with check (es_miembro(establecimiento_id))', t, t);
    execute format('create policy %I_editar on %I for update to authenticated using (es_miembro(establecimiento_id)) with check (es_miembro(establecimiento_id))', t, t);
  end loop;
  -- Configuración del trabajo: todos leen, el administrador edita.
  foreach t in array array['temporadas_servicio','tandas_encierre','insumos','maquinas','catalogos']
  loop
    execute format('create policy %I_leer on %I for select to authenticated using (es_miembro(establecimiento_id))', t, t);
    execute format('create policy %I_admin on %I for all to authenticated using (es_admin(establecimiento_id)) with check (es_admin(establecimiento_id))', t, t);
  end loop;
  -- Plata: solo administradores, también para leer.
  foreach t in array array['presupuestos','cheques','precios_referencia']
  loop
    execute format('create policy %I_admin on %I for all to authenticated using (es_admin(establecimiento_id)) with check (es_admin(establecimiento_id))', t, t);
  end loop;
end $$;

grant select, insert, update on all tables in schema public to authenticated;

-- Catálogo público: se lee por token sin iniciar sesión, solo lo necesario para mostrarlo.
create or replace function catalogo_publico(p_token text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'titulo', c.titulo, 'notas', c.notas, 'precio_kg', c.precio_kg, 'campo', e.nombre, 'localidad', e.localidad,
    'animales', coalesce((select jsonb_agg(jsonb_build_object(
        'caravana', a.caravana, 'sexo', a.sexo, 'raza', a.raza, 'nacimiento', a.nacimiento,
        'kg', (select (ev.datos->>'kg')::numeric from eventos ev where ev.animal_id = a.id and ev.tipo = 'pesada' and ev.borrado_en is null order by ev.fecha desc limit 1),
        'foto', a.foto_path) order by a.caravana)
      from animales a where a.id = any(c.animales) and a.estado = 'activo' and a.borrado_en is null), '[]'::jsonb))
  from catalogos c join establecimientos e on e.id = c.establecimiento_id
  where c.token = p_token and c.activo and c.borrado_en is null
$$;
grant execute on function catalogo_publico(text) to anon, authenticated;

-- Fotos de animales y eventos (Supabase Storage). Cada campo usa la carpeta <establecimiento_id>/.
do $$
begin
  if exists (select 1 from information_schema.schemata where schema_name = 'storage') then
    insert into storage.buckets (id, name, public) values ('fotos', 'fotos', false) on conflict (id) do nothing;
    execute $p$create policy fotos_leer on storage.objects for select to authenticated using (bucket_id = 'fotos' and es_miembro(((storage.foldername(name))[1])::uuid))$p$;
    execute $p$create policy fotos_subir on storage.objects for insert to authenticated with check (bucket_id = 'fotos' and es_miembro(((storage.foldername(name))[1])::uuid))$p$;
  end if;
end $$;
