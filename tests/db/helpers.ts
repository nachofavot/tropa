import postgres from 'postgres'
import { readFileSync, readdirSync } from 'node:fs'
import path from 'node:path'
import { randomUUID } from 'node:crypto'
import { conUsuario, type Tx } from '../../src/lib/db'

export const URL_TEST = process.env.TEST_DB_URL || 'postgres://postgres:postgres@localhost:5432/tropa_test'
export const sqlAdmin = postgres(URL_TEST, { prepare: false, max: 3, onnotice: () => {} })

const STUB = `
do $$ begin
  if not exists (select 1 from pg_roles where rolname='authenticated') then create role authenticated nologin; end if;
  if not exists (select 1 from pg_roles where rolname='anon') then create role anon nologin; end if;
  if not exists (select 1 from pg_roles where rolname='service_role') then create role service_role nologin bypassrls; end if;
end $$;
drop schema if exists public cascade; create schema public;
grant usage on schema public to authenticated, anon, service_role;
drop schema if exists auth cascade; create schema auth;
grant usage on schema auth to authenticated, anon;
create table auth.users(id uuid primary key, email text);
create function auth.uid() returns uuid language sql stable as $f$
  select coalesce(nullif(current_setting('request.jwt.claim.sub', true), ''),
                  (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub'))::uuid $f$;
grant execute on function auth.uid() to authenticated, anon;
`

/** Base limpia con las migraciones aplicadas. */
export async function baseLimpia(sql: postgres.Sql = sqlAdmin) {
  await sql.unsafe(STUB)
  const dir = path.resolve(__dirname, '../../supabase/migrations')
  for (const f of readdirSync(dir).filter(f => f.endsWith('.sql')).sort()) {
    await sql.unsafe(readFileSync(path.join(dir, f), 'utf8'))
  }
}

export async function nuevoUsuario(email = `u${Math.random().toString(36).slice(2, 8)}@prueba.ar`) {
  const id = randomUUID()
  await sqlAdmin`insert into auth.users(id,email) values(${id},${email})`
  return id
}

export const como = <T>(uid: string, fn: (tx: Tx) => Promise<T>) => conUsuario(uid, fn, sqlAdmin)

/** Crea un campo con su admin y devuelve ids. */
export async function campoConAdmin(nombre = 'La Esperanza') {
  const admin = await nuevoUsuario()
  const [{ id }] = await como(admin, tx => tx`select crear_establecimiento(${nombre}, null, null, null) as id`)
  return { admin, est: id as string }
}

export async function agregarMiembro(est: string, rol: 'admin' | 'empleado') {
  const uid = await nuevoUsuario()
  await sqlAdmin`insert into miembros(establecimiento_id, usuario_id, rol) values(${est}, ${uid}, ${rol})`
  return uid
}
