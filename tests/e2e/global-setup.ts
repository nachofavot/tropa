import postgres from 'postgres'

/** Deja la base de e2e vacía y con las migraciones aplicadas. */
export default async function globalSetup() {
  if (process.env.BASE_URL) return
  const adminUrl = 'postgres://postgres:postgres@localhost:5432/postgres'
  const a = postgres(adminUrl, { onnotice: () => {} })
  const [{ n }] = await a`select count(*)::int as n from pg_database where datname='tropa_e2e'`
  if (!n) await a.unsafe('create database tropa_e2e')
  await a.end()
  process.env.TEST_DB_URL = 'postgres://postgres:postgres@localhost:5432/tropa_e2e'
  const { baseLimpia, sqlAdmin } = await import('../db/helpers')
  await baseLimpia(sqlAdmin)
  await sqlAdmin.end()
}
